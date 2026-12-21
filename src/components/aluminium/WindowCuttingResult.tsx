import { PROFILE_LABELS } from './WindowDesignFields';
import { ProfileRole } from '@/lib/api/aluminium';

export type CuttingResult = {
  profileName: string; stockEntryId: number | null; lengthInches: number; remainingInches: number;
  shortageReason?: string; minimumPurchaseLengthInches?: number;
  cuts: Array<{ role: string; lengthInches: number; actualLengthInches?: number; billingLengthInches?: number }>;
};
export default function WindowCuttingResult({ plan }: { plan: CuttingResult[] }) {
  const totalFeet = plan.reduce((sum, bin) => sum + bin.cuts.reduce((length, cut) => length + cut.lengthInches, 0), 0) / 12;
  const missingBars = plan.filter((bin) => !bin.stockEntryId).length;
  const chargedFeet = plan.reduce((sum, bin) => sum + bin.cuts.reduce((length, cut) => length + (cut.billingLengthInches ?? cut.lengthInches), 0), 0) / 12;
  return <div className="space-y-4">
    <p className="text-sm font-medium text-gray-800 dark:text-white/90">Physical aluminium: {totalFeet.toFixed(3)} ft · Charged aluminium: {chargedFeet.toFixed(3)} ft</p>
    {missingBars > 0 && <p role="status" className="rounded-lg bg-warning-50 p-3 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">Some pieces are not in stock. The full material value is still calculated. You can save this quotation or continue after acknowledging the shortage; missing pieces will be marked for purchase.</p>}
    <p className="text-sm">{totalFeet.toFixed(3)} running feet · {plan.reduce((sum, bin) => sum + bin.cuts.length, 0)} cut pieces · {plan.length} stock bars / shop pieces required · <span className={missingBars ? 'text-red-600' : 'text-green-600'}>{missingBars ? `${missingBars} bars short` : 'Stock available'}</span></p>
    {plan.some((bin) => bin.minimumPurchaseLengthInches !== undefined) && <p className="rounded-lg bg-warning-50 p-3 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">Some pieces need a purchase that could not be planned on a full bar: either the profile has no bar length set (Companies → profile items) or the cut is longer than its bar. The reason and minimum length, including saw loss, are shown in each row. The amount is still fully calculated.</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-white/[0.03]"><tr><th className="p-3">Profile</th><th className="p-3">Stock Source</th><th className="p-3">Bar / Required Length (in)</th><th className="p-3">Cuts (inches)</th><th className="p-3">Reusable Leftover (in)</th></tr></thead><tbody>{plan.map((bin, index) => <tr key={index} className="border-t border-gray-100 align-top dark:border-gray-800"><td className="p-3 font-medium">{bin.profileName}</td><td className={`p-3 ${bin.stockEntryId ? '' : 'text-red-600'}`}>{bin.stockEntryId ? `Shop stock #${bin.stockEntryId}` : 'Purchase required'}{bin.shortageReason && <p className="mt-1 max-w-xs text-xs">{bin.shortageReason}</p>}</td><td className="p-3">{bin.lengthInches.toFixed(3)}{bin.minimumPurchaseLengthInches !== undefined && <span className="block text-xs text-amber-700">Minimum purchase length</span>}</td><td className="p-3">{bin.cuts.map((cut, i) => <div key={i}>{PROFILE_LABELS[cut.role as ProfileRole] || (cut.role === 'length' ? 'Piece' : cut.role)}: actual {(cut.actualLengthInches ?? cut.lengthInches).toFixed(3)} / cut {cut.lengthInches.toFixed(3)} / charged {(cut.billingLengthInches ?? cut.lengthInches).toFixed(3)}</div>)}</td><td className="p-3">{bin.remainingInches.toFixed(3)}</td></tr>)}</tbody></table></div>
    <p className="text-xs text-gray-500">Saw loss is included in the cutting plan. Only leftovers from stock actually used are added back on confirmation. Leftovers shown for purchase-required bars are estimates.</p>
  </div>;
}
