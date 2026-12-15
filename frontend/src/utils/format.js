export function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

export function moneyRange(salary) {
  if (!salary || salary.isDisclosed === false || (!salary.min && !salary.max)) return 'Compensation not disclosed'
  const currency = salary.currency || 'INR'
  const format = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
  if (salary.min && salary.max) return `${format(salary.min)} – ${format(salary.max)} / ${salary.payPeriod?.toLowerCase() || 'year'}`
  return `${format(salary.min || salary.max)} / ${salary.payPeriod?.toLowerCase() || 'year'}`
}
