import katex from 'katex';
import { defineHastPlugin, htmlToHast } from 'satteri';

/** Typesets $inline$ and $$display$$ math while the site builds, so pages need no math script. */
export const math = defineHastPlugin({
  name: 'math',
  element: {
    filter: ['code', 'pre'],
    visit(node, ctx) {
      const code = node.tagName === 'pre' ? node.children[0] : node;
      const classes = code?.type === 'element' ? code.properties.className : undefined;
      const displayMode = node.tagName === 'pre';
      if (!Array.isArray(classes) || !classes.includes(displayMode ? 'math-display' : 'math-inline')) {
        return;
      }
      let html = katex.renderToString(ctx.textContent(node), { displayMode });
      // Wide equations scroll sideways on phones, so the keyboard must be able to reach them.
      if (displayMode) html = html.replace('<span', '<span tabindex="0"');
      const tree = htmlToHast(html);
      ctx.replaceNode(node, tree.type === 'root' ? tree.children : tree);
    },
  },
});
