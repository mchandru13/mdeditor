# Manual check: native dialogs

A fixture for verifying the three dialogs that cannot be automated — the file
picker, Print → Save as PDF, and Export → Save as HTML.

Each section below exists for a specific reason. See `manual-check/README.md` for
what to do and what to expect.

## Why a sibling image

The image below is a **relative** reference to a file next to this document:

![relative sibling image](sibling-image.png)

It must render. If it shows a broken-image placeholder the asset protocol is not
serving the document's own folder, which is the fault the Linux release fixed and
which can still regress on Windows. It should be a teal rectangle with a white
diagonal.

## Math and diagrams

Inline maths $e^{i\pi} + 1 = 0$ and a display block:

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

A Mermaid diagram:

```mermaid
graph TD;
  A[Open file] --> B{Rendered?};
  B -- yes --> C[Print];
  B -- no --> D[Investigate];
```

## A deliberate error case

The next diagram is invalid on purpose. It must render as **source plus an error
card**, not crash the preview and not silently disappear:

```mermaid
graph TD;
  this is not valid mermaid syntax !!!
```

## Print pagination

A print check is only meaningful if the document runs past one page — otherwise
"everything is present" is trivially true. The paragraphs below are filler with
distinct markers so a missing page is obvious.

### Page marker 1

The quick brown fox jumps over the lazy dog. Marker ONE. Pack my box with five
dozen liquor jugs. The five boxing wizards jump quickly. Marker ONE again, so a
truncated page is detectable by its absence at the end.

### Page marker 2

Sphinx of black quartz, judge my vow. Marker TWO. How vexingly quick daft zebras
jump. Two driven jocks help fax my big quiz. Marker TWO again.

### Page marker 3

Bright vixens jump; dozy fowl quack. Marker THREE. Jinxed wizards pluck ivy from
the big quilt. Three — and the last marker, which must appear at the very end of
the exported and printed output.

## Formatting that must survive both outputs

| Element | Expectation |
|---|---|
| **Bold** and *italic* | Rendered, not literal asterisks |
| `inline code` | Monospaced, background tint |
| [A link](https://example.com) | Clickable in HTML, plain text in PDF |
| Task list below | Checkboxes render |

- [x] A checked task
- [ ] An unchecked task

> A blockquote, to confirm its left rule survives export.

```js
const exported = function mustSurvive(codeHighlighting) {
  return codeHighlighting !== 'stripped';
};
```

---

End of fixture. If you can read this line in the PDF, the last page was not
dropped.
