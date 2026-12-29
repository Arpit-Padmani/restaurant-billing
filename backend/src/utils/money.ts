export const paiseToRupees = (paise: number) => paise / 100;
export const formatMoney = (paise: number) => `₹${paiseToRupees(paise).toLocaleString("en-IN")}`;
