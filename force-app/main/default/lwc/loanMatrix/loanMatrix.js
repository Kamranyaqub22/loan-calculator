import { LightningElement, api, track } from 'lwc';
import { formatCurrency, formatPercent, computeLoan, getMaxLtv } from 'c/loanUtils';

export default class LoanMatrix extends LightningElement {
  @api rates;
  @api criteria;
  @api propertyValue;
  @api monthlyRent;
  @api brokerFeePct;
  @api procFeePct;
  @track matrixData = [];

  columns = [
    { label: 'Tier', fieldName: 'tier', type: 'text' },
    { label: 'Product', fieldName: 'product', type: 'text' },
    { label: 'Rate', fieldName: 'rate', type: 'text' },
    { label: 'Max LTV', fieldName: 'ltv', type: 'text' },
    { label: 'Gross Loan', fieldName: 'grossLoan', type: 'text' },
    { label: 'ICR', fieldName: 'icr', type: 'text' }
  ];

  @api
  buildMatrix() {
    if (!this.rates || !this.criteria) return;

    const data = [];
    Object.keys(this.rates.RATES).forEach(tier => {
      const products = this.rates.RATES[tier].products;
      Object.keys(products).forEach(product => {
        const rateObj = products[product];
        const rate = Object.values(rateObj)[0];
        const maxLtv = getMaxLtv(this.criteria, 'Residential', tier);
        const result = computeLoan(
          this.propertyValue,
          this.monthlyRent,
          rate,
          this.brokerFeePct,
          this.procFeePct,
          maxLtv
        );
        if (result) {
          data.push({
            id: `${tier}-${product}`,
            tier,
            product,
            rate: formatPercent(rate),
            ltv: formatPercent(maxLtv),
            grossLoan: formatCurrency(result.grossLoan),
            icr: result.icr.toFixed(2)
          });
        }
      });
    });

    this.matrixData = data;
  }
}
