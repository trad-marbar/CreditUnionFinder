import { describe, expect, it } from 'vitest'
import { getPageItems } from '../../src/domain/pagination'

describe('numbered pagination window', () => {
  it('CUF-16 CUF-17 returns no items for zero pages and every page once for seven or fewer pages', () => {
    expect(getPageItems(1, 0)).toEqual([])
    expect(getPageItems(1, 1)).toEqual([1])
    expect(getPageItems(3, 3)).toEqual([1, 2, 3])
    expect(getPageItems(7, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('CUF-17 lists the first five pages before an ellipsis for current pages 1 through 4', () => {
    for (const current of [1, 2, 3, 4]) {
      expect(getPageItems(current, 12)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 12])
      expect(getPageItems(current, 8)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 8])
    }
  })

  it('CUF-17 lists the last five pages after an ellipsis for the last four current pages', () => {
    for (const current of [9, 10, 11, 12]) {
      expect(getPageItems(current, 12)).toEqual([1, 'ellipsis', 8, 9, 10, 11, 12])
    }
    expect(getPageItems(8, 8)).toEqual([1, 'ellipsis', 4, 5, 6, 7, 8])
    expect(getPageItems(5, 8)).toEqual([1, 'ellipsis', 4, 5, 6, 7, 8])
  })

  it('CUF-17 keeps the current page and immediate neighbours between two ellipses in the middle', () => {
    expect(getPageItems(6, 12)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 12])
    expect(getPageItems(5, 12)).toEqual([1, 'ellipsis', 4, 5, 6, 'ellipsis', 12])
    expect(getPageItems(50, 100)).toEqual([1, 'ellipsis', 49, 50, 51, 'ellipsis', 100])
    expect(getPageItems(20, 100)).toEqual([1, 'ellipsis', 19, 20, 21, 'ellipsis', 100])
  })

  it('CUF-17 never duplicates a page and always includes the first, last and current pages', () => {
    for (const total of [8, 9, 10, 12, 25, 100]) {
      for (let current = 1; current <= total; current += 1) {
        const items = getPageItems(current, total)
        const numbers = items.filter((item): item is number => typeof item === 'number')
        expect(new Set(numbers).size).toBe(numbers.length)
        expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
        expect(numbers[0]).toBe(1)
        expect(numbers[numbers.length - 1]).toBe(total)
        expect(numbers).toContain(current)
        expect(items.filter((item) => item === 'ellipsis').length).toBeLessThanOrEqual(2)
      }
    }
  })
})
