import type { ProfileRole, WindowCalculationConfig } from './api/aluminium';

export const CONFIRMED_CUT_ALLOWANCES: Partial<Record<ProfileRole, number>> = {
  outerWidth: 3, outerHeight: 3, palaTop: -0.8, palaBottom: -0.8,
};

export function applyConfirmedCuttingRules(config: WindowCalculationConfig): WindowCalculationConfig {
  return { ...config, rateBasis: 'PER_FOOT', rules: config.rules.map((rule) => ({ ...rule,
    offset: CONFIRMED_CUT_ALLOWANCES[rule.role] ?? rule.offset,
  })) };
}

export function addConfirmedSlidingRules(config: WindowCalculationConfig): WindowCalculationConfig {
  const existing = config.rules.filter((rule) => rule.drawing !== 'two-pala' || CONFIRMED_CUT_ALLOWANCES[rule.role] === undefined);
  return applyConfirmedCuttingRules({ ...config, rules: [...existing,
    { drawing: 'two-pala', role: 'outerWidth', axis: 'width', multiplier: 1, offset: 3, pieces: 2 },
    { drawing: 'two-pala', role: 'outerHeight', axis: 'height', multiplier: 1, offset: 3, pieces: 2 },
    { drawing: 'two-pala', role: 'palaTop', axis: 'palaWidth', multiplier: 1, offset: -0.8, pieces: 2 },
    { drawing: 'two-pala', role: 'palaBottom', axis: 'palaWidth', multiplier: 1, offset: -0.8, pieces: 2 },
  ] });
}
