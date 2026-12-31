/**
 * Fala Aí! palette, built from the four colors of the Brazilian flag.
 *
 * `flagGreen`, `flagYellow` and `flagBlue` are for shapes and large type. White text
 * on `flagGreen` is only readable at large sizes, so anything carrying small white
 * text uses the deeper `green` or `blue`.
 */
export const colors = {
  flagGreen: '#009739',
  flagYellow: '#FFDF00',
  flagBlue: '#012169',
  white: '#FFFFFF',

  green: '#00702C',
  greenSoft: '#DDF3E4',
  greenBorder: '#A3D9B5',

  blue: '#012169',
  blueSoft: '#E4EAF8',
  blueBorder: '#B4C3E6',

  yellowSoft: '#FFF8C9',
  yellowBorder: '#E8C900',

  page: '#F3F8F4',
  border: '#D5E3D9',
  track: '#DCE8E0',

  text: '#0B1B3F',
  textMuted: '#4A5A72',

  onGreenMuted: '#DDF3E4',
  onBlueMuted: '#CBD6F0',

  // Outside the flag on purpose: errors must not look like part of the brand.
  error: '#A61B1B',
  errorSoft: '#FDECEC',
  errorBorder: '#F0A8A8',
} as const;
