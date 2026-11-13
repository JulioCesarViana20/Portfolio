/*
 * Divide um título em letras para a animação 3D, sem estragar a leitura:
 * o texto inteiro fica num span .sr-only (leitores de tela leem normal) e as
 * letras ficam aria-hidden. Palavras não quebram no meio.
 */
export function splitHeading(element) {
  if (!element || element.dataset.split === "true") return [];
  const text = element.textContent.replace(/\s+/g, " ").trim();
  if (!text) return [];
  element.dataset.split = "true";

  const readable = document.createElement("span");
  readable.className = "sr-only";
  readable.textContent = text;

  const visual = document.createElement("span");
  visual.className = "split";
  visual.setAttribute("aria-hidden", "true");

  const chars = [];
  text.split(" ").forEach((word, index) => {
    if (index > 0) visual.append(" ");
    const wordEl = document.createElement("span");
    wordEl.className = "split__word";
    Array.from(word).forEach((letter) => {
      const charEl = document.createElement("span");
      charEl.className = "split__char";
      charEl.textContent = letter;
      wordEl.append(charEl);
      chars.push(charEl);
    });
    visual.append(wordEl);
  });

  element.replaceChildren(readable, visual);
  return chars;
}
