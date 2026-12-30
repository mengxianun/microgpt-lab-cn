(() => {
  const root = document.getElementById("next-word-kitchen");
  const buttons = Array.from(root.querySelectorAll("button"));
  const clue = root.querySelector(".clue");
  const chart = root.querySelector(".choices");
  const announcement = root.querySelector(".sr-only");
  const words = ["糖","牛奶","盐","其他"];
  const cases = [
    {start:"咖啡太苦了", values:[62,29,1,8]},
    {start:"汤太淡了", values:[3,1,85,11]},
    {start:"咖啡太苦了，但我不想加糖", values:[2,74,1,23]}
  ];
  const rows = words.map(word => {
    const line = document.createElement("div");
    line.className = "choice-line";
    const label = document.createElement("span");
    label.textContent = word;
    const track = document.createElement("div");
    track.className = "bar";
    track.setAttribute("aria-hidden","true");
    const fill = document.createElement("div");
    fill.className = "fill";
    track.append(fill);
    const figure = document.createElement("span");
    figure.className = "text-end";
    line.append(label,track,figure);
    chart.append(line);
    return {line,fill,figure};
  });
  function show(i) {
    const item = cases[i];
    const max = Math.max(...item.values);
    buttons.forEach((button,k) => button.setAttribute("aria-pressed",String(k === i)));
    clue.textContent = item.start;
    rows.forEach(({line,fill,figure},k) => {
      const value = item.values[k];
      line.classList.toggle("top-word", value === max);
      fill.style.width = value+"%";
      figure.textContent = value+"%";
    });
    announcement.textContent = item.start+"，我想加点。示例中概率最高的是"+words[item.values.indexOf(max)]+"，"+max+"%。";
  }
  function restore(state) {
    const index = state?.caseIndex;
    show(Number.isInteger(index) && index >= 0 && index < cases.length ? index : 0);
  }
  buttons.forEach((button,i) => button.addEventListener("click", () => {
    show(i);
    Lab.save('context',{caseIndex:i});
  }));
  restore(Lab.read('context'));

})();
