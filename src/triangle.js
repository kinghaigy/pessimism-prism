export function renderFortune(element, text) {
  const namespace = "http://www.w3.org/2000/svg";
  const words = text.split(/\s+/);
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Text measurement is unavailable");

  for (let size = 56; size >= 20; size--) {
    measure.font = `700 ${size}px Arial, Helvetica, sans-serif`;
    const remaining = [...words];
    const lines = [];
    for (let y = 200; y <= 650 && remaining.length; y += size * 1.22) {
      const width = 840 * (1 - (y + size * 0.25 - 80) / 728) - 70;
      let line = remaining.shift();
      if (measure.measureText(line).width > width) break;
      while (remaining.length && measure.measureText(`${line} ${remaining[0]}`).width <= width) {
        line += ` ${remaining.shift()}`;
      }
      lines.push({ text: line, y });
    }
    if (remaining.length || lines.map((line) => line.text).join(" ") !== text) continue;
    element.replaceChildren(...lines.map((line) => {
      const span = document.createElementNS(namespace, "tspan");
      span.setAttribute("x", "500");
      span.setAttribute("y", String(line.y));
      span.textContent = line.text;
      return span;
    }));
    element.setAttribute("font-size", String(size));
    element.setAttribute("aria-label", text);
    return;
  }
  throw new Error("Prediction is too long to fit inside the triangle");
}
