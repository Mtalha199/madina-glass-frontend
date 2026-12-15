import type { ProfileRole, WindowCalculationConfig } from './api/aluminium';

export const CONFIRMED_CUT_ALLOWANCES: Partial<Record<ProfileRole, number>> = {
  outerLeft: 3, outerRight: 3, outerTop: 3, outerBottom: 3,
  outerWidth: 3, outerHeight: 3, palaTop: -0.8, palaBottom: -0.8,
  palaLeft: 0, palaRight: 0,
};

export function applyConfirmedCuttingRules(config: WindowCalculationConfig): WindowCalculationConfig {
  const rules = config.rules.filter((rule) => {
    if (config.outerAdjustmentInches !== undefined && rule.role.startsWith('outer')) return false;
    if (rule.drawing !== 'two-pala') return true;
    // Two-pala jali comes from "With Jali" at pala size (mirrors backend).
    if (rule.role === 'jali') return false;
    if (config.palaHeightAdjustmentInches !== undefined && ['palaLeft', 'palaRight'].includes(rule.role)) return false;
    if (config.palaWidthAdjustmentInches !== undefined && ['palaTop', 'palaBottom'].includes(rule.role)) return false;
    return true;
  });
  return { ...config, rateBasis: 'PER_FOOT', rules: rules.flatMap((rule): WindowCalculationConfig['rules'] => {
    if (rule.pieces === 2 && rule.role === 'outerWidth') return [{ ...rule, role: 'outerTop', pieces: 1 }, { ...rule, role: 'outerBottom', pieces: 1 }];
    if (rule.pieces === 2 && rule.role === 'outerHeight') return [{ ...rule, role: 'outerLeft', pieces: 1 }, { ...rule, role: 'outerRight', pieces: 1 }];
    return [{ ...rule }];
  }) };
}

export function addConfirmedSlidingRules(config: WindowCalculationConfig): WindowCalculationConfig {
  const existing = config.rules.filter((rule) => rule.drawing !== 'two-pala' || CONFIRMED_CUT_ALLOWANCES[rule.role] === undefined);
  // Shop worker's two-pala rule: outer +3, pala height - 1.6,
  // pala width (width - 6.1) / 2 = width / 2 - 3.05.
  return applyConfirmedCuttingRules({ ...config, outerAdjustmentInches: 3, palaHeightAdjustmentInches: -1.6, palaWidthAdjustmentInches: -3.05, rules: [...existing,
    { drawing: 'two-pala', role: 'outerLeft', axis: 'height', multiplier: 1, offset: 3, pieces: 1 },
    { drawing: 'two-pala', role: 'outerRight', axis: 'height', multiplier: 1, offset: 3, pieces: 1 },
    { drawing: 'two-pala', role: 'outerTop', axis: 'width', multiplier: 1, offset: 3, pieces: 1 },
    { drawing: 'two-pala', role: 'outerBottom', axis: 'width', multiplier: 1, offset: 3, pieces: 1 },
    { drawing: 'two-pala', role: 'palaTop', axis: 'palaWidth', multiplier: 1, offset: -0.8, pieces: 2 },
    { drawing: 'two-pala', role: 'palaLeft', axis: 'palaHeight', multiplier: 1, offset: 0, pieces: 2 },
    { drawing: 'two-pala', role: 'palaRight', axis: 'palaHeight', multiplier: 1, offset: 0, pieces: 2 },
    { drawing: 'two-pala', role: 'palaBottom', axis: 'palaWidth', multiplier: 1, offset: -0.8, pieces: 2 },
  ] });
}

export function getOuterAdjustment(config?: WindowCalculationConfig | null): number {
  if (config?.outerAdjustmentInches !== undefined) return config.outerAdjustmentInches;
  const previous = config?.rules.filter((rule) => rule.role.startsWith('outer')) || [];
  return previous.length && previous.every((rule) => rule.offset === previous[0].offset) ? previous[0].offset : 3;
}

export function getPalaAdjustments(config?: WindowCalculationConfig | null) {
  const previous = (roles: string[], fallback: number) => {
    const rows = config?.rules.filter((rule) => rule.drawing === 'two-pala' && roles.includes(rule.role)) || [];
    return rows.length && rows.every((rule) => rule.offset === rows[0].offset) ? rows[0].offset : fallback;
  };
  return {
    palaHeightAdjustmentInches: config?.palaHeightAdjustmentInches ?? previous(['palaLeft', 'palaRight'], 0),
    palaWidthAdjustmentInches: config?.palaWidthAdjustmentInches ?? previous(['palaTop', 'palaBottom'], -0.8),
  };
}

export function getQuotationRules(config: WindowCalculationConfig | null | undefined, drawings: WindowCalculationConfig['rules'][number]['drawing'][]): WindowCalculationConfig['rules'] {
  if (!config) return [];
  const outer: WindowCalculationConfig['rules'] = config.outerAdjustmentInches === undefined ? [] : [...new Set(drawings)].flatMap((drawing): WindowCalculationConfig['rules'] => [
    { drawing, role: 'outerLeft', axis: 'height', multiplier: 1, offset: config.outerAdjustmentInches!, pieces: 1 },
    { drawing, role: 'outerRight', axis: 'height', multiplier: 1, offset: config.outerAdjustmentInches!, pieces: 1 },
    { drawing, role: 'outerTop', axis: 'width', multiplier: 1, offset: config.outerAdjustmentInches!, pieces: 1 },
    { drawing, role: 'outerBottom', axis: 'width', multiplier: 1, offset: config.outerAdjustmentInches!, pieces: 1 },
  ]);
  const pala: WindowCalculationConfig['rules'] = [];
  if (drawings.includes('two-pala')) {
    if (config.palaHeightAdjustmentInches !== undefined) for (const role of ['palaLeft', 'palaRight'] as const) pala.push({ drawing: 'two-pala', role, axis: 'height', multiplier: 1, offset: config.palaHeightAdjustmentInches, pieces: 2 });
    if (config.palaWidthAdjustmentInches !== undefined) for (const role of ['palaTop', 'palaBottom'] as const) pala.push({ drawing: 'two-pala', role, axis: 'width', multiplier: 0.5, offset: config.palaWidthAdjustmentInches, pieces: 2 });
  }
  return [...outer, ...pala, ...applyConfirmedCuttingRules(config).rules.filter((rule) => drawings.includes(rule.drawing))];
}

export function addMissingPalaSideRules(config: WindowCalculationConfig, drawing: WindowCalculationConfig['rules'][number]['drawing'] = 'two-pala'): WindowCalculationConfig {
  const sides: WindowCalculationConfig['rules'] = [
    { drawing, role: 'palaTop', axis: 'palaWidth', multiplier: 1, offset: -0.8, pieces: drawing === 'two-pala' ? 2 : 1 },
    { drawing, role: 'palaLeft', axis: 'palaHeight', multiplier: 1, offset: 0, pieces: drawing === 'two-pala' ? 2 : 1 },
    { drawing, role: 'palaRight', axis: 'palaHeight', multiplier: 1, offset: 0, pieces: drawing === 'two-pala' ? 2 : 1 },
    { drawing, role: 'palaBottom', axis: 'palaWidth', multiplier: 1, offset: -0.8, pieces: drawing === 'two-pala' ? 2 : 1 },
  ];
  const missing = sides.filter((side) => !config.rules.some((rule) => rule.drawing === drawing && rule.role === side.role));
  return applyConfirmedCuttingRules({ ...config, rules: [...config.rules, ...missing] });
}
