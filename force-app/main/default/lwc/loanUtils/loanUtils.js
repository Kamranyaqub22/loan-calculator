/**
 * Utilities that mirror the React calculator behaviour for:
 * - Dataset resolution (Residential/Commercial, Retention/Core, 65/75 bands)
 * - Rate assembly (Tracker margin + BBR, Core floor)
 * - Loan math: ICR, LTV, gross/net
 * - Matrix building across fee columns
 */

//
// ---------- Formatters ----------
//
export function formatCurrency(value) {
    if (isNaN(value)) return '£0';
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(value);
  }
  export function formatPercent(value, digits = 2) {
    if (isNaN(value)) return '0%';
    return `${(value * 100).toFixed(digits)}%`;
  }
  
  //
  // ---------- Dataset selection ----------
  /**
   * pickRatesDataset
   * Chooses which rates block to use based on context
   */
  export function pickRatesDataset(ratesJson, { propertyType, isRetention, retentionBand, isCore }) {
    // Defaults from JSON
    const coreFloor = ratesJson.CORE_FLOOR_RATE || 0;
    const stdBBR = propertyType === 'Commercial'
      ? (ratesJson.STANDARD_BBR_Commercial ?? ratesJson.STANDARD_BBR ?? 0)
      : (ratesJson.STANDARD_BBR ?? 0);
  
    // Stress BBR (for ICR calc on trackers)
    const stressBBR = propertyType === 'Commercial'
      ? (ratesJson.STRESS_BBR_Commercial ?? ratesJson.STRESS_BBR ?? stdBBR)
      : (ratesJson.STRESS_BBR ?? stdBBR);
  
    // Fee columns
    const feeKeys =
      isRetention
        ? (propertyType === 'Commercial'
            ? (ratesJson.FEE_COLUMN_KEYS?.RetentionCommercial || [])
            : (ratesJson.FEE_COLUMN_KEYS?.RetentionResidential || []))
        : (propertyType === 'Commercial'
            ? (ratesJson.FEE_COLUMN_KEYS?.Commercial || [])
            : (ratesJson.FEE_COLUMN_KEYS?.Residential || []));
  
    let ratesObj;
    if (isCore) {
      if (isRetention) {
        ratesObj = (retentionBand === '65')
          ? (ratesJson.RATES_Core_Retention_65 || {})
          : (ratesJson.RATES_Core_Retention_75 || {});
      } else {
        ratesObj = (ratesJson.RATES_Core || {});
      }
    } else if (isRetention) {
      if (propertyType === 'Commercial') {
        // Commercial Retention (if provided)
        // Often embedded under RATES_Retention_65/75.Commercial
        ratesObj = (retentionBand === '65')
          ? (ratesJson.RATES_Retention_65?.Commercial || {})
          : (ratesJson.RATES_Retention_75?.Commercial || {});
      } else {
        // Residential Retention
        ratesObj = (retentionBand === '65')
          ? (ratesJson.RATES_Retention_65?.Residential || {})
          : (ratesJson.RATES_Retention_75?.Residential || {});
      }
    } else {
      // Purchase/Remortgage standard
      ratesObj = (propertyType === 'Commercial')
        ? (ratesJson.RATES_Commercial || {})
        : (ratesJson.RATES || {});
    }
  
    return {
      ratesObj,                      // e.g. { "Tier 1": { products: {...} }, ... }
      feeCols: feeKeys,              // array like [6,4,3,2] or [5.5,3.5,...]
      bbr: stressBBR,                // use stress BBR for ICR on trackers
      floorRate: isCore ? coreFloor : 0
    };
  }
  
  //
  // ---------- Policy helpers ----------
  export function getMaxLtv(criteriaJson, propertyType = 'Residential', tier = 'Tier 1', isRetention = false) {
    const rules = criteriaJson?.CRITERIA_CONFIG?.maxLTVRules;
    if (!rules) {
      // sensible defaults
      return propertyType === 'Commercial' ? 0.70 : 0.75;
    }
    // Default LTV by PT
    let base = rules.default?.[propertyType];
    if (!base) base = (propertyType === 'Commercial' ? 70 : 75);
  
    // Example override rule (you can add more if in your criteria.js)
    // If Tier 3, drop 5% for example
    if (tier === 'Tier 3') base = Math.max(0, base - 5);
  
    // Retention specific overrides (example if configured)
    if (isRetention && rules.retention?.[propertyType]?.[String(base)]) {
      base = rules.retention[propertyType][String(base)];
    }
  
    return base / 100;
  }
  
  /**
   * ICR thresholds per type (minimal mirror of your React logic; customise as needed)
   */
  export function getIcrThreshold(ratesJson, propertyType, isTracker) {
    // Slightly stricter for trackers
    if (propertyType === 'Commercial') {
      return isTracker ? (ratesJson.LOAN_LIMITS?.Commercial?.MIN_ICR_TRK ?? 1.35)
                       : (ratesJson.LOAN_LIMITS?.Commercial?.MIN_ICR_FIX ?? 1.30);
    }
    // Residential
    return isTracker ? (ratesJson.LOAN_LIMITS?.Residential?.MIN_ICR_TRK ?? 1.30)
                     : (ratesJson.LOAN_LIMITS?.Residential?.MIN_ICR_FIX ?? 1.25);
  }
  
  //
  // ---------- Core math ----------
  export function computeLoanAmount(propertyValue, monthlyRent, effRate, maxLtv, ratesJson, propertyType) {
    const grossByLtv = propertyValue * maxLtv;
  
    // Assume fixed by default; if you pass isTracker true you can tweak externally
    const isTracker = false;
    const icrNeed = getIcrThreshold(ratesJson, propertyType, isTracker);
  
    const monthlyStress = (grossByLtv * effRate) / 12;
    const icr = monthlyRent / monthlyStress;
  
    let grossLoan;
    if (icr < icrNeed) {
      grossLoan = (monthlyRent * 12 * icrNeed) / effRate;
    } else {
      grossLoan = grossByLtv;
    }
  
    // Loan limits
    const limits = ratesJson.LOAN_LIMITS?.[propertyType] || {};
    const minLoan = (propertyType === 'Commercial') ? (ratesJson.MIN_LOAN_Commercial ?? ratesJson.MIN_LOAN ?? 0) : (ratesJson.MIN_LOAN ?? 0);
    const maxLoan = (propertyType === 'Commercial') ? (ratesJson.MAX_LOAN_Commercial ?? ratesJson.MAX_LOAN ?? Number.MAX_SAFE_INTEGER) : (ratesJson.MAX_LOAN ?? Number.MAX_SAFE_INTEGER);
  
    let bounded = Math.max(grossLoan, minLoan);
    bounded = Math.min(bounded, maxLoan);
  
    const ltv = bounded / propertyValue;
    return { grossLoan: bounded, icr, ltv };
  }
  
  export function computeFees(grossLoan, brokerFeePct, procFeePct) {
    const brokerFee = (Number(brokerFeePct) / 100) * grossLoan;
    const procFee = (Number(procFeePct) / 100) * grossLoan;
    return {
      brokerFee,
      procFee,
      totalFees: brokerFee + procFee
    };
  }
  
  //
  // ---------- Matrix builder ----------
  export function buildMatrixRows(ratesJson, criteriaJson, { propertyValue, monthlyRent, brokerFeePct, procFeePct, ctx }) {
    const rows = [];
    const { ratesObj, feeCols, bbr, floorRate } = pickRatesDataset(ratesJson, ctx);
  
    if (!ratesObj) return rows;
  
    Object.keys(ratesObj).forEach(tier => {
      const products = ratesObj[tier]?.products || {};
      const maxLtv = getMaxLtv(criteriaJson, ctx.propertyType, tier, ctx.isRetention);
  
      Object.keys(products).forEach(prodName => {
        const prod = products[prodName];
        const isTracker = !!prod.isMargin;
  
        // For each fee column available in the chosen mode
        const effectiveFeeCols = feeCols && feeCols.length ? feeCols : Object.keys(prod).filter(k => k !== 'isMargin');
        effectiveFeeCols.forEach(colKey => {
          const base = Number(prod[colKey]);
          if (isNaN(base)) return;
  
          // Build the effective rate:
          // - trackers: margin + BBR (stress)
          // - apply Core floor if specified
          let stressRate = isTracker ? (base + (bbr || 0)) : base;
          if (floorRate) stressRate = Math.max(stressRate, floorRate);
  
          // Compute gross loan & icr
          const loan = computeLoanAmount(propertyValue, monthlyRent, stressRate, maxLtv, ratesJson, ctx.propertyType);
          const fees = computeFees(loan.grossLoan, brokerFeePct, procFeePct);
          const netLoan = loan.grossLoan - fees.totalFees;
  
          // Styling: simple visual cue (green if icr≥threshold and ltv≤max)
          const icrNeed = getIcrThreshold(ratesJson, ctx.propertyType, isTracker);
          const ok = loan.icr >= icrNeed && loan.ltv <= maxLtv;
          const rowClass = ok ? 'slds-theme_success' : 'slds-theme_warning';
  
          rows.push({
            id: `${tier}-${prodName}-${colKey}`,
            tier,
            product: prodName,
            feeCol: String(colKey),
            ratePct: formatPercent(stressRate),
            maxLtvPct: formatPercent(maxLtv),
            grossLoan: formatCurrency(loan.grossLoan),
            netLoan: formatCurrency(netLoan),
            icr: loan.icr.toFixed(2),
            rowClass
          });
        });
      });
    });
  
    return rows;
  }
  