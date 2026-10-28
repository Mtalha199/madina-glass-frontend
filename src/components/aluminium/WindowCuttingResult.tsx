import { PROFILE_LABELS } from './WindowDesignFields';
import { ProfileRole } from '@/lib/api/aluminium';

export type CuttingResult = {
  profileName: string; stockEntryId: number | null; lengthInches: number; remainingInches: number;
  cuts: Array<{ role: string; lengthInches: number }>;
};
export default function WindowCuttingResult({ plan }: { plan: CuttingResult[] }) {
  const totalFeet = plan.reduce((sum, bin) => sum + bin.cuts.reduce((length, cut) => length + cut.lengthInches, 0), 0) / 12;
  const missingBars = plan.filter((bin) => !bin.stockEntryId).length;
  return <div className="space-y-4 rounded-xl border p-4">
    <h3 className="text-lg font-semibold">Calculated Material & Cutting List</h3>
    <p className="text-sm">{totalFeet.toFixed(3)} running feet · {plan.reduce((sum, bin) => sum + bin.cuts.length, 0)} cut pieces · {plan.length} stock bars / shop pieces required · <span className={missingBars ? 'text-red-600' : 'text-green-600'}>{missingBars ? `${missingBars} bars short` : 'Stock available'}</span></p>
    <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-gray-50 dark:bg-gray-800"><tr><th className="p-3">Profile</th><th className="p-3">Stock Source</th><th className="p-3">Bar Length (in)</th><th className="p-3">Cuts (inches)</th><th className="p-3">Reusable Leftover (in)</th></tr></thead><tbody>{plan.map((bin, index) => <tr key={index} className="border-t"><td className="p-3 font-medium">{bin.profileName}</td><td className={`p-3 ${bin.stockEntryId ? '' : 'text-red-600'}`}>{bin.stockEntryId ? `Shop stock #${bin.stockEntryId}` : 'Purchase required'}</td><td className="p-3">{bin.lengthInches.toFixed(3)}</td><td className="p-3">{bin.cuts.map((cut, i) => <div key={i}>{PROFILE_LABELS[cut.role as ProfileRole] || cut.role}: {cut.lengthInches.toFixed(3)}</div>)}</td><td className="p-3">{bin.remainingInches.toFixed(3)}</td></tr>)}</tbody></table></div>
    <p className="text-xs text-gray-500">Saw loss is included in the cutting plan. Reusable leftovers are added to shop stock when the quotation is confirmed.</p>
  </div>;
}
