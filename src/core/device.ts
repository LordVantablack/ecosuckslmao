/** What to call what they're holding, so nobody on a laptop is told about "this phone". */
export const device = () => (matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer')
