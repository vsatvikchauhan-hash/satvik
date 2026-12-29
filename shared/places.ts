export const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
  'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
]

const NORTH_EAST = ['Arunachal Pradesh', 'Assam', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Tripura']

// First two digits of a PIN code, and every state that uses them. Kept loose on purpose:
// wrongly refusing a real address loses an order.
const ZONES: [from: number, to: number, states: string[]][] = [
  [11, 11, ['Delhi']],
  [12, 13, ['Haryana', 'Chandigarh']],
  [14, 16, ['Punjab', 'Chandigarh', 'Haryana']],
  [17, 17, ['Himachal Pradesh']],
  [18, 19, ['Jammu and Kashmir', 'Ladakh']],
  [20, 28, ['Uttar Pradesh', 'Uttarakhand']],
  [30, 34, ['Rajasthan']],
  [36, 39, ['Gujarat', 'Dadra and Nagar Haveli and Daman and Diu']],
  [40, 44, ['Maharashtra', 'Goa']],
  [45, 49, ['Madhya Pradesh', 'Chhattisgarh']],
  [50, 53, ['Telangana', 'Andhra Pradesh', 'Puducherry']],
  [56, 59, ['Karnataka']],
  [60, 60, ['Tamil Nadu', 'Puducherry']],
  [61, 66, ['Tamil Nadu']],
  [67, 69, ['Kerala', 'Lakshadweep', 'Puducherry']],
  [70, 74, ['West Bengal', 'Sikkim', 'Andaman and Nicobar Islands']],
  [75, 77, ['Odisha']],
  [78, 79, NORTH_EAST],
  [80, 85, ['Bihar', 'Jharkhand']],
  [90, 99, STATES], // army post offices
]

/** Empty when India Post uses no PIN codes with this start. */
export const statesForPin = (pin: string): string[] => {
  const zone = Number(pin.slice(0, 2))
  return ZONES.find(([from, to]) => zone >= from && zone <= to)?.[2] ?? []
}
