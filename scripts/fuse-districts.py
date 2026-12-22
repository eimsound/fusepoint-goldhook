"""Compile the nine local dust2-web surveys. No downloads or writes to source.
Run from the Fuse root with Python 3.10+, numpy and scipy.
Coordinate system: one metre per horizontal sample, heights in centimetres.
"""
from pathlib import Path
from collections import defaultdict
import base64
import gzip
import json
import re
import struct

import numpy as np
from scipy.spatial import cKDTree
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'dust2-web'
OUT = ROOT / 'dist'
NAMES = {
    'de_dust2': '炙热沙城 II', 'de_mirage': '荒漠迷城', 'de_inferno': '炼狱小镇',
    'de_nuke': '核子危机', 'de_ancient': '远古遗迹', 'de_anubis': '阿努比斯',
    'de_cache': '死城之谜', 'de_train': '列车停放站', 'de_vertigo': '殒命大厦',
}


def constant(path, name):
    source = (SRC / path).read_text('utf8')
    value = re.search(r'export const ' + name + r'\s*=\s*(.*)', source)[1]
    return json.JSONDecoder().raw_decode(value)[0]


def packed(data):
    return base64.b64encode(data).decode('ascii')


def survey(mid):
    # Each visibility key represents a 2m cube containing a tested eye position.
    data = (SRC / f'client/map-repairs/{mid}.bin').read_bytes()
    assert data[:4] == b'MRF1'
    raw = gzip.decompress(data[8:])
    assert len(raw) == int.from_bytes(data[4:8], 'little')
    header = json.loads(raw[4:4 + int.from_bytes(raw[:4], 'little')])
    assert header['id'] == mid and header['zoneStep'] == 2
    key = np.array(header['zones'])
    x = np.rint(key / 1048576)
    y = np.rint((key - x * 1048576) / 1024)
    z = key - x * 1048576 - y * 1024
    cells = np.stack([x, y, z], axis=1) * 2 + 1
    cells[:, 1] -= 1.615
    return data, header, cells, raw


def panels(header, raw):
    """Vertical surface spans in the supplied MRF1 mesh, sampled at 20 cm.
    Paint-only overlays, glass, exterior scenery and tiny fittings don't block.
    """
    n = int.from_bytes(raw[:4], 'little')
    offset = 4 + ((n + 3) & ~3)
    offset += sum(d*2 + nv*4*paint for _, nv, _, d, paint in header['edits'])
    parts = []
    vertices_all = []
    # Replacement props carry absolute millimetres, independently of the
    # missing material slots in the base scene. Include them in collision.
    for _, _, _, nv, nf in header.get('paint', []):
        vertices = np.frombuffer(raw,'<i4',nv*3,offset).reshape(-1,3).astype('f')*.001
        triangles = np.frombuffer(raw,'<u2',nf*3,offset+nv*24).reshape(-1,3)
        offset += nv*24 + nf*6
        vertices_all.append(vertices)
        parts.append(vertices[triangles])
    for kind, x, y, z, step, nv, nf in header['cells']:
        vertices = np.frombuffer(raw, dtype='<u2' if step else '<f4', count=nv*3, offset=offset).reshape(-1, 3)
        offset += nv*(10 if step else 16)
        triangles = np.frombuffer(raw, dtype='<u2', count=nf*3, offset=offset).reshape(-1, 3)
        offset += nf*6 + (nv*6 if kind >= 4 else 0)
        if step:
            vertices = (vertices.astype('f')*step + np.array([x, y, z], dtype='f'))*.001
        vertices_all.append(vertices)
        if kind in (0, 1, 4):
            parts.append(vertices[triangles])
    faces = np.concatenate(parts)
    normal = np.cross(faces[:, 1]-faces[:, 0], faces[:, 2]-faces[:, 0])
    area = np.linalg.norm(normal, axis=1)
    wall = faces[(area > .22) & (abs(normal[:, 1]) < area*.19)]
    wall = wall[np.ptp(wall[:, :, 1], axis=1) > .5]
    # Slice each triangle along its longest horizontal direction.
    dim = np.where(np.ptp(wall[:, :, 0],axis=1)>np.ptp(wall[:, :, 2],axis=1),0,2)
    x = wall[np.arange(len(wall))[:,None],np.arange(3),dim[:,None]]
    order = np.argsort(x, axis=1)
    a,b,c = np.take_along_axis(wall,order[:,:,None],axis=1).transpose(1,0,2)
    out=[]
    for u,v in [(a,b),(b,c)]:
        count=np.ceil(np.linalg.norm((v-u)[:,[0,2]],axis=1)*5).astype(int)
        i=np.repeat(np.arange(len(u)),count)
        alpha=(np.arange(len(i))-np.repeat(np.cumsum(count)-count,count)+.5)/count[i]
        p=u[i]+(v[i]-u[i])*alpha[:,None]
        j=dim[i]
        row=np.arange(len(i))
        f=(p[row,j]-a[i,j])/(c[i,j]-a[i,j])
        y=a[i,1]+f*(c[i,1]-a[i,1])
        out.append(np.column_stack([p[:,0],p[:,2],np.minimum(p[:,1],y),np.maximum(p[:,1],y)]))
    return np.concatenate(out), np.concatenate(vertices_all), wall


def cover_data(w,h,origin,grid,wall,vertices):
    """Preserve low islands of cover instead of growing towers on small props.
    Only promote surfaces with a measured silhouette and a nearby walkable floor.
    Keep vertical triangles that project into the remaining playable cells.
    """
    floor = np.zeros((h,w), 'f')
    for key,level in grid:
        floor[key//w,key%w] = level*.01
    gaps, _ = ndimage.label(floor==0)
    counts = np.bincount(gaps.ravel())
    nearest=ndimage.distance_transform_edt(floor==0,return_distances=False,return_indices=True)
    base=floor[tuple(nearest)]
    x,y,z=(vertices-origin).T
    x,z=np.floor(x).astype(int),np.floor(z).astype(int)
    mask=(x>=0)&(x<w)&(z>=0)&(z<h)
    x,y,z=x[mask],y[mask],z[mask]
    height=y-base[z,x]
    mid=(height>.55)&(height<2.55)
    cap=np.zeros((h,w),'f')
    np.maximum.at(cap,(z[mid],x[mid]),y[mid])
    tall=np.bincount(gaps[z,x][(height>=2.55)&(height<4.8)],minlength=len(counts))
    low=[]
    for i in np.flatnonzero((counts<=32)&(counts>0)):
        if not i:continue
        island=gaps==i
        samples=cap[island & (cap>0)]
        if not len(samples) or np.ptp(base[island])>.75:continue
        if tall[i]>6:continue
        top=round(float(np.max(samples))*20)
        for k in np.flatnonzero(island.ravel()):low.append([k,top])
    # Clip at compile time to the playable envelope. Keep triangles in full
    # local XYZ coordinates so the client and server intersect identical planes.
    surface = wall-origin
    minimum,maximum=surface.min(axis=1),surface.max(axis=1)
    center=(minimum+maximum)*.5
    x,z=np.floor(center[:,0]).astype(int),np.floor(center[:,2]).astype(int)
    valid=(x>=0)&(x<w)&(z>=0)&(z<h)
    x,z=x.clip(0,w-1),z.clip(0,h-1)
    valid&=(floor[z,x]>0)&(minimum[:,1]<base[z,x]+2.4)&(maximum[:,1]>base[z,x]+.38)
    valid&=np.amax(maximum[:,[0,2]]-minimum[:,[0,2]],axis=1)<14
    # Centimetre-quantised mesh. The playable area is always under 250 m.
    return (packed(np.asarray(low,dtype='<u2').tobytes()),
            packed(np.rint(surface[valid]*100).astype('<i2').tobytes()))


def envelope(w,h,origin,grid,vertices):
    """Close incomplete building silhouettes behind the actual play area.
    Quantise only the missing backing, never a supplied vertex or a floor.
    """
    pad = 12
    shape = h+pad*2,w+pad*2
    floors = np.zeros(shape, 'f')
    for k,y in grid:
        floors[k//w+pad,k%w+pad] = y/100
    near,idx = ndimage.distance_transform_edt(floors==0,return_indices=True)
    base = floors[tuple(idx)]
    x,y,z = (vertices-origin).T
    x,z = np.floor(x).astype(int)+pad,np.floor(z).astype(int)+pad
    valid = (x>=0)&(z>=0)&(x<shape[1])&(z<shape[0])
    x,y,z=x[valid],y[valid],z[valid]
    # Ignore distant lamps and antenna tips. Fill gaps between the edges
    # of the same eave rather than growing a tower below every single pole.
    above=y-base[z,x]
    high=(above>2.6)&(above<16)
    samples = np.zeros(shape, 'f')
    np.maximum.at(samples,(z[high],x[high]),y[high])
    cap = ndimage.maximum_filter(ndimage.grey_closing(samples,size=(6,6)),size=3)
    cap = ndimage.percentile_filter(cap,55,size=5)
    buildings = np.maximum(ndimage.median_filter(base,5)+3.6,cap-.45)
    heights = np.rint(buildings*2).clip(0,255).astype('u1')
    heights[(near>9)&(cap<base+3)]=0
    heights[floors>0]=0
    # Run-length encoding keeps the offline map selector and server small.
    flat=heights.ravel()
    starts=np.r_[0,np.flatnonzero(np.diff(flat))+1,len(flat)]
    stream=bytearray()
    for a,b in zip(starts,starts[1:]):
        stream.extend(struct.pack('<HB',int(b-a),int(flat[a])))
    return packed(stream)


def refine(nodes,w,h,origin,points,faces):
    # Avoid expanding a 2 m observation into a solid structure. Never cut
    # a corridor demonstrated by the recorded foot positions on that floor.
    x,z,low,high=(faces-[origin[0],origin[2],origin[1],origin[1]]).T
    ix,iz=np.floor(x).astype(int),np.floor(z).astype(int)
    local=(ix>=0)&(ix<w)&(iz>=0)&(iz<h)
    inside=local & (abs(x-ix-.5)<.46) & (abs(z-iz-.5)<.46) & (high-low>.37)
    keys=ix+iz*w
    spans=defaultdict(list)
    for k,a,b in zip(keys[inside],low[inside],high[inside]):
        spans[k].append((a,b))
    cloud = cKDTree(points-origin)
    candidates = [(k,y) for k,levels in nodes.items() for y in levels
                  if any(b>y/100+.62 and a<y/100+1.68 for a,b in spans.get(k,()))]
    if candidates:
        dist,_=cloud.query([[k%w+.5,y/100,k//w+.5] for k,y in candidates])
        for (k,y),d in zip(candidates,dist):
            if d>.82:
                nodes[k].remove(y)
    # Keep original eaves and rooflines above each reconstructed facade.
    roof=np.zeros(w*h,dtype='f')
    np.maximum.at(roof,keys[local],high[local])
    return roof


def tracks(mid):
    records = json.loads((SRC / f'server/data/team-rounds/{mid}.json').read_text('utf8'))
    precise, starts = [], {'T': [], 'CT': []}
    for rd in records['rounds']:
        for track in rd['tracks'].values():
            if not track:
                continue
            starts[rd['side']].append(track[0][1:4])
            precise.extend(sample[1:4] for sample in track if sample[6] > 0)
    if mid == 'de_dust2':
        meta = constant('shared/map-data.js', 'MAP')
        def point(p):
            return [p[a] for a in 'xyz']
        nav = {node['id']: node for node in meta['nav']}
        for n in nav.values():
            a = np.array(point(n))
            precise.append(a)
            for i in n['neighbors']:
                if i not in nav:
                    continue
                b = np.array(point(nav[i]))
                d = np.linalg.norm(b-a)
                if d < 9 and abs(a[1]-b[1]) < 2.5:
                    precise.extend(np.linspace(a, b, int(d)+2)[1:-1])
        starts = {side: [point(p) for p in pts] for side, pts in meta['spawns'].items()}
    # Stationary players should not outweigh an entire path.
    pts = np.asarray(precise)
    return pts[np.unique(np.rint(pts * 3), axis=0, return_index=True)[1]], starts


def floors(cells, samples):
    # Pull the quantised vertical observations towards actual measured foot levels.
    d, idx = cKDTree(samples).query(cells, k=6)
    for i, heights in enumerate(samples[idx, 1]):
        near = heights[(d[i] < 3.1) & (abs(heights-cells[i, 1]) < 1.25)]
        if len(near):
            cells[i, 1] = np.median(near)
    points = np.concatenate([cells, samples])
    base = np.floor(points.min(axis=0)).astype(int)-4
    points -= base
    w, _, h = np.ceil(points.max(axis=0)).astype(int)+4
    assert w*h < 65535
    tree = cKDTree(points[:, [0, 2]])
    grid = np.indices((h, w))[::-1].reshape(2, -1).T+.5
    nodes = defaultdict(list)
    for key, neighbors in enumerate(tree.query_ball_point(grid, 2.45)):
        if not neighbors:
            continue
        index = np.array(neighbors)
        x, y, z = points[index].T
        d = np.hypot(x-grid[key, 0], z-grid[key, 1])
        radius = np.where(index < len(cells), 2.2, 1.53)
        valid = d <= radius
        if not valid.any():
            continue
        weighted = np.where(index < len(cells), .72, 1.6)/(d+.4)**2
        order = y.argsort()
        for layer in np.split(order, np.flatnonzero(np.diff(y[order]) > 1.75)+1):
            if valid[layer].any():
                nodes[key].append(round(np.average(y[layer], weights=weighted[layer])*100))
    return nodes, w, h, base


def connect(nodes, w):
    links = defaultdict(list)
    for key, levels in nodes.items():
        for y in levels:
            links[key, y]
            for offset in (1, w):
                for h in nodes.get(key+offset, ()):
                    if abs(h-y) <= 115:
                        links[key, y].append((key+offset, h))
                        links[key+offset, h].append((key, y))
    remaining, groups = set(links), []
    while remaining:
        q = [remaining.pop()]
        for v in q:
            for n in links[v]:
                if n in remaining:
                    remaining.remove(n)
                    q.append(n)
        groups.append(q)
    return sorted(groups, key=len, reverse=True)


def axis_bounds(hull):
    box = []
    for axis in np.eye(3):
        interval = next(r[3:] for r in hull if np.allclose(r[:3], axis, atol=1e-6))
        box.append(interval)
    return np.array(box)


def compile_map(mid, data, zones):
    raw, header, cells, unpacked = data
    points, starts = tracks(mid)
    nodes, w, h, origin = floors(cells, points)
    faces,vertices,wall = panels(header,unpacked)
    roof = refine(nodes,w,h,origin,points,faces)
    groups = connect(nodes, w)
    main = groups[0]
    # Close narrow sampling gaps between disconnected parts of a route.
    def xyz(node):
        k, y = node
        return [k % w+.5, y/100, k//w+.5]
    for group in groups[1:]:
        if len(group) < 10:
            continue
        scale = [1, 2.2, 1]
        pos = np.array(list(map(xyz, main))) * scale
        more = np.array(list(map(xyz, group))) * scale
        ds, ix = cKDTree(pos).query(more)
        j = ds.argmin()
        a, b = pos[ix[j]] / scale, more[j] / scale
        if ds[j] > 16:
            continue
        length = np.linalg.norm((a-b)[[0, 2]])
        if abs(a[1]-b[1]) > length*.85:
            continue
        for x, y, z in np.linspace(a, b, int(length*3)+2):
            for offset in [0, 1, w]:
                levels = nodes[int(x) + int(z)*w + offset]
                if all(abs(v-y*100) > 115 for v in levels):
                    levels.append(round(y*100))
        main.extend(group)
    grid = sorted(connect(nodes, w)[0])
    cover,panes=cover_data(w,h,origin,grid,wall,vertices)
    eaves = np.array([round(min(25,max(0,roof[k]))*10) for k,_ in grid],dtype='u1')
    coords = np.array(list(map(xyz, grid))) + origin
    def seats(side):
        pts = np.asarray(starts[side])
        center = np.median(pts, axis=0)
        dist = cKDTree(pts).query(coords)[0]
        order = np.argsort(dist+.1*np.linalg.norm(coords-center, axis=1))
        out = []
        for n in order:
            if all(np.linalg.norm(coords[n]-coords[i]) >= 1.9 for i in out):
                out.append(int(n))
            if len(out) == 5:
                break
        print(side, round(max(dist[out]), 1), end=' ')
        return out
    def site(name):
        hulls = zones[mid]['sites'][name]['hulls']
        boxes = np.array(list(map(axis_bounds, hulls)))
        center = np.mean(boxes.mean(axis=2), axis=0)
        center[1] = boxes[:, 1, 0].min()
        delta = (coords-center)*[1, 2, 1]
        anchor = int(np.argmin(np.linalg.norm(delta, axis=1)))
        print(name, np.round(coords[anchor]-center, 1), end=' ')
        return dict(anchor=anchor, hulls=hulls)
    print(mid, len(grid), end=' ')
    dataset = dict(name=NAMES[mid], w=int(w), h=int(h), origin=origin.tolist(),
                   preview=packed((SRC / f'scripts/maps/mode-previews/{mid}-thumb.webp').read_bytes()),
                   yaw=json.loads((SRC/'shared/performance-skies.json').read_text('utf8'))[mid]['yaw'],
                   spawns=[seats(s) for s in ('T','CT')], sites=[site(s) for s in 'AB'],
                   samples=len(cells), triangles=sum(c[-1] for c in header['cells']+header.get('paint', [])),
                   blocks=envelope(w,h,origin,grid,vertices),cover=cover,panes=panes,
                   eaves=packed(eaves.tobytes()),
                   grid=packed(np.asarray(grid, dtype='<u2').tobytes()))
    print()
    # Serve only the selected map's existing visual data, never the source tree.
    finishes = f'client/map-finishes/{mid}.js'
    packet = [mid, packed(raw), constant(finishes, 'packed'), constant(finishes, 'finishes'),
              packed((SRC / f'client/flat-skies/{mid}.webp').read_bytes())]
    (OUT / f'fuse-maps/{mid}.js').write_text('/*! ETO-ze/dust2-web · see NOTICES.txt */\nwindow.dispatchEvent(new CustomEvent("fuse-district",{detail:'+
        json.dumps(packet, ensure_ascii=True, separators=(',', ':'))+'}));\n', encoding='utf8')
    return dataset


if __name__ == '__main__':
    (OUT / 'fuse-maps').mkdir(exist_ok=True)
    zones = constant('shared/bomb-zones-data.js', 'BOMB_ZONES')
    compiled = {mid: compile_map(mid, survey(mid), zones) for mid in NAMES}
    license_text = '\n\n'.join((SRC / name).read_text('utf8').strip()
                                for name in ['LICENSE.md','THIRD-PARTY-NOTICES.md'])
    prefix = '/*! Derived from local ETO-ze/dust2-web · https://github.com/ETO-ze/dust2-web\n'+license_text+'\n*/\n'
    (OUT/'fuse-maps/NOTICES.txt').write_text(prefix, encoding='utf8')
    prefix = prefix.split('## Match review data')[0]+'Full notices: fuse-maps/NOTICES.txt\n*/\n'
    (OUT/'js/art/districts.js').write_text(prefix+'// Generated by scripts/fuse-districts.py\nexport const SURVEYS={\n'+
        ',\n'.join(k+':'+json.dumps(v, ensure_ascii=False, separators=(',', ':')) for k,v in compiled.items())+'\n}\n', encoding='utf8')
