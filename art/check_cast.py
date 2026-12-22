"""Run with blender -b --python-exit-code 1 -P art/check_cast.py in the project."""
from collections import Counter
from pathlib import Path

import bpy
from mathutils.bvhtree import BVHTree


class Components:
    def __init__(self, size):
        self.parent = list(range(size))

    def root(self, i):
        while self.parent[i] != i:
            self.parent[i] = self.parent[self.parent[i]]
            i = self.parent[i]
        return i

    def join(self, a, b):
        a, b = self.root(a), self.root(b)
        self.parent[max(a, b)] = min(a, b)


def check(obj):
    mesh = obj.data
    points = [v.co.copy() for v in mesh.vertices]
    triangles = [tuple(t.vertices) for t in mesh.loop_triangles]
    uv = mesh.uv_layers.active.data
    assert 0 < len(triangles) < 6000, (obj.name, 'triangle budget')
    assert min(p.z for p in points) >= -1e-5, (obj.name, 'below floor')
    assert all(abs(sum(g.weight for g in v.groups)-1) < 1e-5 for v in mesh.vertices), (obj.name, 'binding')
    pieces = Components(len(points))
    edges = Counter()
    volume = Counter()
    for t in mesh.loop_triangles:
        assert t.area > 1e-10, (obj.name, 'zero area', t.index)
        a, b, c = (uv[i].uv for i in t.loops)
        assert abs((a-b).cross(c-b)) > 1e-10, (obj.name, 'collapsed UV', t.index)
        i, j, k = t.vertices
        pieces.join(i, j)
        pieces.join(i, k)
        edges.update(((i, j), (j, k), (k, i)))
    assert all(n == edges[j, i] == 1 for (i, j), n in edges.items()), (obj.name, 'open or inconsistent edge')
    for i, j, k in triangles:
        volume[pieces.root(i)] += points[i].dot(points[j].cross(points[k]))
    assert min(volume.values()) > 0, (obj.name, 'inverted shell')

    # Separate closed pieces deliberately overlap at their attachments. Only
    # crossings *within* one shell are invalid. Test the attachment graph too.
    tree = BVHTree.FromPolygons(points, triangles, all_triangles=True)
    contacts = Components(len(points))
    for i, j in tree.overlap(tree):
        if i >= j:
            continue
        a, b = triangles[i], triangles[j]
        left, right = pieces.root(a[0]), pieces.root(b[0])
        if left == right:
            assert not set(a).isdisjoint(b), (obj.name, 'self intersection', i, j)
        else:
            contacts.join(left, right)
    assert len({contacts.root(k) for k in volume}) == 1, (obj.name, 'detached part')
    images = [n.image for n in mesh.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE']
    assert len(images) == 1 and images[0].packed_file and min(images[0].size) > 0, (obj.name, 'atlas')
    print(obj.name, len(triangles), 'triangles,', len(volume), 'closed parts')


bpy.ops.wm.open_mainfile(filepath=str(Path(__file__).parent / 'studio' / 'cast.blend'),
                         load_ui=False, use_scripts=False)
cast = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert len(cast) == 12
for character in cast:
    check(character)
