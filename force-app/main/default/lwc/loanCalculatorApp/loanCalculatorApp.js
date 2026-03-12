import { LightningElement, track } from 'lwc';
import criteriaData from './sampleCriteria';
import ratesData from './sampleRates';


import {
    formatCurrency,
    formatPercent,
    pickRatesDataset,
    getMaxLtv,
    computeLoanAmount,
    computeFees,
    buildMatrixRows
  } from 'c/loanUtils';
  
  
  export default class LoanCalculatorApp extends LightningElement {
    // Data
    criteria;
    rates;
  
    // UI / inputs
    @track statusMessage = 'Loading rate data...';
    @track propertyType = 'Residential'; // Residential | Commercial | Semi-Commercial (if present)
    @track isRetention = false;
    @track isCore = false;
    @track retentionLtvBand = '75'; // '75' | '65' (only when isRetention)
    @track propertyValue = null;
    @track monthlyRent = null;
    @track brokerFeePct = 0;
    @track procFeePct = 0;
    @track tier = null;        // optional single calc Tier
    @track productType = null; // optional single calc Product
  
    // Results
    @track singleResult;
    @track matrixRows = [];
  
    // Options
    propertyTypeOptions = [
      { label: 'Residential', value: 'Residential' },
      { label: 'Commercial', value: 'Commercial' }
    ];
    retentionLtvOptions = [
      { label: '75%', value: '75' },
      { label: '65%', value: '65' }
    ];
  
    get retentionDisabled() {
      return !this.isRetention;
    }
  
    // Dynamic options from the picked dataset
    get tierOptions() {
      if (!this.rates) return [];
      const { ratesObj } = pickRatesDataset(this.rates, {
        propertyType: this.propertyType,
        isRetention: this.isRetention,
        retentionBand: this.retentionLtvBand,
        isCore: this.isCore
      });
      return Object.keys(ratesObj || {}).map(t => ({ label: t, value: t }));
    }
  
    get productOptions() {
      if (!this.rates) return [];
      const { ratesObj } = pickRatesDataset(this.rates, {
        propertyType: this.propertyType,
        isRetention: this.isRetention,
        retentionBand: this.retentionLtvBand,
        isCore: this.isCore
      });
      const firstTier = ratesObj ? Object.keys(ratesObj)[0] : null;
      if (!firstTier) return [];
      const prods = ratesObj[firstTier]?.products || {};
      return Object.keys(prods).map(p => ({ label: p, value: p }));
    }
  
    connectedCallback() {
      Promise.all([
        fetch(criteriaResource).then(r => r.json()),
        fetch(ratesResource).then(r => r.json())
      ])
        .then(([criteria, rates]) => {
          this.criteria = criteria;
          this.rates = rates;
          this.statusMessage = '✅ Rate & Criteria data loaded.';
        })
        .catch(err => {
          // Still allow UI, but no calc until fixed
          // eslint-disable-next-line no-console
          console.error('Failed to load JSON resources', err);
          this.statusMessage = '❌ Failed to load criteria/rates JSON.';
        });
    }
  
    handleToggle(e) {
      const { name, checked } = e.target;
      this[name] = checked;
    }
  
    handleChange(e) {
      const { name, value } = e.target;
      this[name] = value;
    }
  
    calculateAll() {
      if (!this.rates || !this.criteria) {
        this.statusMessage = '⚠️ Data not loaded.';
        return;
      }
      if (!this.propertyValue || !this.monthlyRent) {
        this.statusMessage = '⚠️ Enter Property Value and Monthly Rent.';
        return;
      }
  
      // Build matrix (all tiers/products/fee columns)
      const ctx = {
        propertyType: this.propertyType,
        isRetention: this.isRetention,
        retentionBand: this.retentionLtvBand, // '65' or '75'
        isCore: this.isCore
      };
  
      const rows = buildMatrixRows(this.rates, this.criteria, {
        propertyValue: Number(this.propertyValue),
        monthlyRent: Number(this.monthlyRent),
        brokerFeePct: Number(this.brokerFeePct) || 0,
        procFeePct: Number(this.procFeePct) || 0,
        ctx
      });
  
      this.matrixRows = rows;
      this.statusMessage = `✅ Matrix built: ${rows.length} rows`;
  
      // Optional single selection (if user picked a Tier & Product)
      this.singleResult = null;
      if (this.tier && this.productType) {
        const { ratesObj, feeCols, bbr, floorRate } = pickRatesDataset(this.rates, ctx);
        const tierNode = ratesObj[this.tier];
        const prodNode = tierNode?.products?.[this.productType];
        if (prodNode) {
          // choose the first available fee col in dataset to demonstrate single calc
          const feeKey = (feeCols && feeCols.length ? feeCols[0] : Object.keys(prodNode)[0]);
          const isMargin = !!prodNode.isMargin;
          const raw = prodNode[feeKey];
          const stressRate = isMargin ? (raw + (bbr || 0)) : raw;
          const effRate = Math.max(stressRate, floorRate || 0);
  
          const maxLtv = getMaxLtv(this.criteria, this.propertyType, this.tier, this.isRetention);
          const loan = computeLoanAmount(Number(this.propertyValue), Number(this.monthlyRent), effRate, maxLtv,
            this.rates, this.propertyType);
  
          const fees = computeFees(loan.grossLoan, Number(this.brokerFeePct) || 0, Number(this.procFeePct) || 0);
          const netLoan = loan.grossLoan - fees.totalFees;
  
          this.singleResult = {
            ratePct: formatPercent(effRate),
            maxLtvPct: formatPercent(maxLtv),
            grossLoan: formatCurrency(loan.grossLoan),
            netLoan: formatCurrency(netLoan),
            icr: loan.icr.toFixed(2)
          };
        }
      }
    }
  }
  