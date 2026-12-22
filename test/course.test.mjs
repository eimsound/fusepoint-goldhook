import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Course, sanitizeCourse } from '../dist/js/course.js';
import { settings } from '../dist/js/room.js';
import { createGame, step } from '../dist/js/sim.js';
const track=[[110,100],[1090,620],[600,100],[110,620],[1090,100],[600,620]].map(([x,y])=>({x,y}));
test('Room track keeps six numbered, separated coordinates and no extra properties',()=>{
  const valid=settings({modes:['race'],course:track.map(p=>({...p,foo:17}))});
  assert.deepEqual(valid.course,track);
  assert.notEqual(valid.course[0],track[0]);
  assert.deepEqual(settings({bots:3},valid).course,track);
  assert.equal(settings({course:null},valid).course,null);
  const invalid=[null, {}, new Array(6),track.slice(1),[...track,track[0]]];
  for(const q of [{x:NaN,y:100},{x:'110',y:100},{x:-1,y:100},{x:1200,y:600},null,{x:580,y:105}])invalid.push([q,...track.slice(1)]);
  for(const v of invalid)assert.equal(sanitizeCourse(v),null);
});
test('Dragging into another gate, through the boundaries and around the arena always produces a valid course',()=>{
  const editor={points:sanitizeCourse(track),selected:1,render(){}};
  for(let i=0;i<600;i++) {
    editor.selected=i%6;
    const prev=editor.points.slice();
    Course.prototype.move.call(editor,600+Math.sin(i)*812,360+Math.cos(i*.65)*420);
    assert.deepEqual(Course.prototype.value.call(editor),editor.points);
    assert.ok(editor.points.every((q,j)=>j===i%6||q===prev[j]));
  }
});
test('Custom gates reach all ten racers in exact order and the race completes',()=>{
  const seats=Array.from({length:10},(_,i)=>({id:'p'+i,skin:i,name:String(i),bot:true}));
  const s=createGame(seats,{modes:['race'],course:track,difficulty:'hard',seed:817});
  assert.deepEqual(s.zones.map(({x,y})=>({x,y})),track);
  assert.deepEqual(s.zones.map(z=>z.n),[1,2,3,4,5,6]);
  for(let i=0;i<1400;i++)step(s);
  assert.equal(s.phase,'result');
  assert.ok(s.players.every(p=>p.score>0));
});
