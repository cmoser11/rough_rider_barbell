"use client"

import useToggleState from "@lib/hooks/use-toggle-state"
import type { StoreSizeChart } from "@lib/data/size-charts"
import Modal from "@modules/common/components/modal"

/** "Size guide" link that opens the product's measurements table. */
const SizeGuideButton = ({ chart }: { chart: StoreSizeChart }) => {
  const { state, open, close } = useToggleState()
  const unit = chart.unit === "cm" ? "cm" : "in"

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="self-start text-small-regular underline underline-offset-4 text-ui-fg-subtle hover:text-ui-fg-base"
        data-testid="size-guide-button"
      >
        Size guide
      </button>
      <Modal isOpen={state} close={close} size="large" data-testid="size-guide-modal">
        <Modal.Title>Size guide: {chart.name}</Modal.Title>
        <div className="overflow-auto pt-4">
          <table className="w-full text-small-regular border-collapse">
            <thead>
              <tr className="border-b border-ui-border-base text-left">
                <th className="py-2 pr-4 font-semibold">Size</th>
                {chart.table.columns.map((column) => (
                  <th key={column} className="py-2 pr-4 font-semibold">
                    {column} ({unit})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.table.rows.map((row) => (
                <tr key={row.size} className="border-b border-ui-border-base last:border-0">
                  <td className="py-2 pr-4 font-semibold">{row.size}</td>
                  {row.values.map((value, i) => (
                    <td key={i} className="py-2 pr-4">
                      {value || "-"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {chart.notes && <p className="pt-4 text-small-regular text-ui-fg-subtle">{chart.notes}</p>}
        </div>
      </Modal>
    </>
  )
}

export default SizeGuideButton
