import {
  MARGINS,
  PAPER_SIZES,
  type PageMargin,
  type PaperSize,
  type PageSetting,
} from '../../lib/page';

interface PageControlsProps {
  page: PageSetting;
  onChange: (page: PageSetting) => void;
  /** Disabled with no document, and in Edit Mode where there is no preview. */
  disabled?: boolean;
}

/**
 * Paper size and margin for the reading page.
 *
 * Two selects rather than a list of combinations: size and margin are
 * independent choices, and pairing them would give twelve menu entries instead
 * of three plus four. Both live in the status bar beside the zoom stepper,
 * because that is already where reading controls are and the toolbar has no
 * room left at the minimum window width.
 */
export function PageControls({ page, onChange, disabled = false }: PageControlsProps) {
  return (
    <div className="page-group" role="group" aria-label="Page size">
      <label className="page-select">
        <span className="visually-hidden">Paper size</span>
        <select
          value={page.paper}
          disabled={disabled}
          onChange={(event) =>
            onChange({ ...page, paper: event.target.value as PaperSize })
          }
          aria-label="Paper size"
        >
          {PAPER_SIZES.map((size) => (
            <option key={size.id} value={size.id}>
              {size.label}
            </option>
          ))}
        </select>
      </label>

      <label className="page-select">
        <span className="visually-hidden">Page margin</span>
        <select
          value={page.margin}
          disabled={disabled}
          onChange={(event) =>
            onChange({ ...page, margin: event.target.value as PageMargin })
          }
          aria-label="Page margin"
        >
          {MARGINS.map((margin) => (
            <option key={margin.id} value={margin.id}>
              {margin.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
