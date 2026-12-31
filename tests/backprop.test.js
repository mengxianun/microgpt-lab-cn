// Run with node --test tests/backprop.test.js
const assert = require("node:assert/strict");
const test = require("node:test");
const { value, forward, backward, oneStep, twoPaths, lessonEngine } = require("../labs/backprop.js");

test("receipt gradients and simultaneous updates at each learning rate", () => {
  const model = lessonEngine([2, 3]);
  for (const [rate, expected, total, loss] of [
    [.01, [5.4, 10.6], 42.6, 151.38],
    [.05, [7, 13], 53, 24.5],
    [.1, [9, 16], 66, 18],
    [.5, [25, 40], 170, 6050]
  ]) {
    const {before, after} = model.oneStep(60, [5, 10], rate);
    assert.equal(before.prediction.data, 40);
    assert.equal(before.loss.data, 200);
    assert.equal(before.prediction.grad, -20);
    assert.deepEqual(before.params.map(x => x.grad), [-40, -60]);
    assert.deepEqual(after.params.map(x => x.data), expected);
    assert.ok(Math.abs(after.prediction.data-total) < 1e-10);
    assert.ok(Math.abs(after.loss.data-loss) < 1e-10);
  }
});

test("shrinking the price increment approaches each partial derivative", () => {
  const model = lessonEngine([2, 3]);
  const {before} = model.oneStep(60, [5, 10]);
  before.params.forEach((p, i) => {
    let distance = Infinity;
    for (const h of [1, .1, .01, .001]) {
      const trial = before.params.map((v, j) => model.value(v.data + (i === j ? h : 0)));
      const slope = (model.forward(trial, 60).loss.data - before.loss.data) / h;
      const gap = Math.abs(slope - p.grad);
      assert.ok(gap < distance);
      distance = gap;
    }
    assert.ok(distance < .005);
  });
});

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
