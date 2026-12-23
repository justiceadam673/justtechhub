/** The header floats over coloured sections, so each opening tells it which colours to use. */
export function colourHeader(background: string, text: string, dot: string) {
  const { style } = document.documentElement;
  style.setProperty("--head-bg", background);
  style.setProperty("--head", text);
  style.setProperty("--head-dot", dot);
  style.setProperty("--head-on", text === "#FFFFFF" ? "#0D0B2B" : "#FFFFFF");
}

export function resetHeader() {
  for (const name of ["--head-bg", "--head", "--head-dot", "--head-on"]) document.documentElement.style.removeProperty(name);
}
