import { blank, lparen, rparen, space } from '../Constants'

export const spaceAfter = (string?: string | null) =>
  (string && string.length)
    ? string + space
    : blank

export const spaceBefore = (string?: string | null) =>
  (string && string.length)
    ? space + string
    : blank

export const spaceAround = (string?: string | null) =>
  (string && string.length)
    ? space + string + space
    : blank

export const parens = (string?: string | null) =>
  (string && string.length)
    ? lparen + string + rparen
    : blank