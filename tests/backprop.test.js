// Run with node --test tests/backprop.test.js
const assert = require("node:assert/strict");
const test = require("node:test");
const { value, forward, backward, oneStep, twoPaths } = require("../labs/backprop.js");

test("all three targets separate gradients from updates", () => {
  for (const [target, gradients, prediction, loss] of [
    [100, [-20,-40,-100],86,98],
    [80,[0,0,0],80,0],
    [60,[20,40,100],74,98]
  ]) {
    const {before, after}=oneStep(target);
    assert.equal(before.prediction.data,80);
    assert.equal(before.loss.data, target===80?0:200);
    assert.deepEqual(before.params.map(x=>x.data),[10,10,10]);
    assert.deepEqual(before.params.map(x=>x.grad),gradients);
    assert.equal(after.prediction.data,prediction);
    assert.equal(after.loss.data,loss);
    backward(before.loss);
    assert.deepEqual(before.params.map(x=>x.grad),gradients);
  }
});

test("gradients agree with independent two-sided numerical differences",()=>{
  const h=1e-5;
  for (const starting of [[10,10,10],[-2.3,5.5,7],[0,2,1]]) {
    const original=forward(starting.map(x=>value(x)),100);
    backward(original.loss);
    original.params.forEach((p,i)=>{
      const evaluate=delta=>forward(starting.map((x,k)=>value(x+(k===i?delta:0))),100).loss.data;
      const estimate=(evaluate(h)-evaluate(-h))/(2*h);
      assert.ok(Math.abs(p.grad-estimate)<1e-6);
    });
  }
});

test("two paths can add or cancel",()=>{
  for (const b of [3,0,-1]) {
    const start=twoPaths(2,b);
    const next=twoPaths(2.01,b);
    assert.equal(start.gradA,b+1);
    assert.equal(start.gradB,2);
    assert.ok(Math.abs(next.total-start.total-.01*start.gradA)<1e-12);
  }
});
