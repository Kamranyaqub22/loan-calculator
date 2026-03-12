{
    "RATES": {
      "Tier 1": {
        "products": {
          "2yr Fix": { "6": 0.0589, "4": 0.0639, "3": 0.0679, "2": 0.0719 },
          "3yr Fix": { "6": 0.0639, "4": 0.0679, "3": 0.0719, "2": 0.0749 },
          "2yr Tracker": { "6": 0.0159, "4": 0.0209, "3": 0.0249, "2": 0.0289, "isMargin": true }
        }
      },
      "Tier 2": {
        "products": {
          "2yr Fix": { "6": 0.0639, "4": 0.0679, "3": 0.0719, "2": 0.0749 },
          "3yr Fix": { "6": 0.0679, "4": 0.0719, "3": 0.0759, "2": 0.0789 },
          "2yr Tracker": { "6": 0.0209, "4": 0.0259, "3": 0.0299, "2": 0.0339, "isMargin": true }
        }
      }
    },
    "FEE_COLUMN_KEYS": {
      "Residential": [6, 4, 3, 2],
      "Commercial": [6, 4, 2],
      "RetentionResidential": [5.5, 3.5, 2.5, 1.5],
      "RetentionCommercial": [5.5, 3.5, 1.5]
    },
    "LOAN_LIMITS": {
      "Residential": { "MAX_ROLLED_MONTHS": 9, "MAX_DEFERRED_FIX": 0.0125, "MAX_DEFERRED_TRACKER": 0.02, "MIN_ICR_FIX": 1.25, "MIN_ICR_TRK": 1.3, "TOTAL_TERM": 10 },
      "Commercial": { "MAX_ROLLED_MONTHS": 6, "MAX_DEFERRED_FIX": 0.0125, "MAX_DEFERRED_TRACKER": 0.015, "MIN_ICR_FIX": 1.3, "MIN_ICR_TRK": 1.35, "TOTAL_TERM": 10 }
    },
    "CORE_FLOOR_RATE": 0.055,
    "STANDARD_BBR": 0.04,
    "STRESS_BBR": 0.0425,
    "MIN_LOAN": 150000,
    "MAX_LOAN": 3000000
  }
  