// Traduit le CSS de Tailwind 4 pour les anciens téléphones (Chrome 80, iOS 13).

const SIDES = {
  "padding-inline": ["padding-left", "padding-right"],
  "padding-block": ["padding-top", "padding-bottom"],
  "margin-inline": ["margin-left", "margin-right"],
  "margin-block": ["margin-top", "margin-bottom"],
  "inset-inline": ["left", "right"],
  "inset-block": ["top", "bottom"],
  inset: ["top", "right", "bottom", "left"],
};

// Découpe "a calc(b c)" en ["a", "calc(b c)"].
function parts(value) {
  const out = [""];
  let depth = 0;
  for (const char of value.trim()) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === " " && depth === 0) out.push("");
    else out[out.length - 1] += char;
  }
  return out.filter(Boolean);
}

module.exports = () => ({
  postcssPlugin: "sado-old-phones",
  OnceExit(root, { AtRule }) {
    // Valeurs de départ des variables : toujours écrites, et plus seulement pour les
    // navigateurs que Tailwind sait reconnaître.
    root.walkAtRules("supports", (rule) => {
      if (rule.params.includes("-moz-orient") || rule.params.includes("margin-trim")) rule.replaceWith(rule.nodes);
    });

    root.walkDecls((decl) => {
      const sides = SIDES[decl.prop];
      if (sides) {
        const values = parts(decl.value);
        if (values.length === 1) {
          for (const prop of sides) decl.cloneBefore({ prop, value: decl.value });
          decl.remove();
        }
      } else if (decl.prop === "translate" && decl.value !== "none") {
        decl.replaceWith(decl.clone({ prop: "transform", value: `translate(${parts(decl.value).join(", ")})` }));
      } else if (decl.prop === "scale" && decl.value !== "none") {
        decl.replaceWith(decl.clone({ prop: "transform", value: `scale(${parts(decl.value).slice(0, 2).join(", ")})` }));
      } else if (decl.prop === "rotate" && decl.value !== "none") {
        decl.replaceWith(decl.clone({ prop: "transform", value: `rotate(${decl.value})` }));
      }
    });

    const fallback = new AtRule({ name: "layer", params: "base", nodes: [] });
    root.walkRules((rule) => {
      // .x:is(:where(.peer):checked ~ *) devient .peer:checked ~ .x
      rule.selector = rule.selector.replace(/^((?:\\.|[^\s:>~+,])+):is\(:where\((\.\w+)\)(:[\w-]+) ?(~|) ?\*\)/, (_, self, marker, state, link) => `${marker}${state} ${link ? "~ " : ""}${self}`);
      // :where(.space-y-4 > :not(:last-child)) : copie sans :where, dans la couche la plus
      // faible pour ne jamais l'emporter sur une autre classe.
      const wrapped = /^:where\((.+>\s*:not\(:last-child\))\)$/.exec(rule.selector);
      if (wrapped) fallback.append(rule.clone({ selector: wrapped[1] }));
    });
    if (fallback.nodes.length) root.append(fallback);
  },
});
module.exports.postcss = true;
