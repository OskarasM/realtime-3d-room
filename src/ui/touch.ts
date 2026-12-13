/** A finger and nothing else. A laptop with a touchscreen still has keys. */
export const TOUCH =
  typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches
