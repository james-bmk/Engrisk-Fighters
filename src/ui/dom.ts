import { STRINGS as S } from './strings';

/** Minimal element builder. Text is always set as text, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { testid?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  const { testid, ...rest } = props;
  Object.assign(node, rest);
  if (testid) node.dataset.testid = testid;
  node.append(...children);
  return node;
}

/** The box for typing English. Enter sends the answer. */
export function answerInput(value: string, disabled: boolean, draft: (text: string) => void, submit: (text: string) => void) {
  const input = el('input', {
    type: 'text', value, testid: 'answer', disabled, placeholder: S.typeHere, spellcheck: false, maxLength: 200,
    oninput: () => draft(input.value),
    onkeydown: (ev) => {
      if (ev.key === 'Enter' && !ev.isComposing && !ev.repeat) { ev.preventDefault(); submit(input.value); }
      // A fight key still held down when the question opens must not fill the box.
      else if (ev.repeat && ev.key.length === 1) ev.preventDefault();
    },
  });
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('aria-label', S.typeHere);
  return input;
}
