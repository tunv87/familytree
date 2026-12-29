/**
 * Gia phả mẫu · Họ Trần (Tuy Phước, Bình Định): a made-up family shown at #/demo, so anyone can
 * see how the app works before creating their own. Read-only, bundled with the app, never
 * written to the database. 26 people over 4 generations: 19 in họ Trần and 7 in họ Hoàng,
 * the family of Hoàng Thị Thu (p19), wife of Trần Quốc Bảo (p09).
 */
import type { People } from '../data/people';
import type { Family, FamilyDate, Gender, Person } from '../data/types';

export const DEMO_ID = 'demo';
export const DEMO_ME = 'p15';
export const DEMO_PLACE = 'Tuy Phước, Bình Định';

const y = (year: number): FamilyDate => ({ cal: 's', y: year });
const lunar = (d: number, m: number, year: number): FamilyDate => ({ cal: 'l', d, m, y: year });

function P(
  name: string,
  gender: Gender,
  born: number,
  extra: Partial<Person> & { spouse?: string } = {},
): Person {
  const { spouse, ...rest } = extra;
  return {
    name,
    gender,
    birth: y(born),
    place: DEMO_PLACE,
    ...(spouse ? { spouses: { [spouse]: true as const } } : {}),
    ...rest,
  };
}

export const DEMO_PEOPLE: People = {
  // Đời 1
  p01: P('Trần Văn Phúc', 'm', 1920, { spouse: 'p02', deceased: true, death: lunar(15, 1, 1995) }),
  p02: P('Lê Thị An', 'f', 1923, { spouse: 'p01', deceased: true, death: lunar(24, 12, 2002) }),
  // Đời 2
  p03: P('Trần Văn Minh', 'm', 1946, {
    fatherId: 'p01',
    motherId: 'p02',
    order: 1,
    spouse: 'p04',
    deceased: true,
    death: lunar(10, 3, 2018),
  }),
  p04: P('Nguyễn Thị Hoa', 'f', 1949, { spouse: 'p03' }),
  p05: P('Trần Văn Hùng', 'm', 1951, { fatherId: 'p01', motherId: 'p02', order: 2, spouse: 'p06' }),
  p06: P('Phạm Thị Lan', 'f', 1954, { spouse: 'p05' }),
  p07: P('Trần Thị Mai', 'f', 1956, { fatherId: 'p01', motherId: 'p02', order: 3, spouse: 'p08' }),
  p08: P('Đỗ Văn Thành', 'm', 1955, { spouse: 'p07' }),
  // Đời 3
  p09: P('Trần Quốc Bảo', 'm', 1982, { fatherId: 'p03', motherId: 'p04', order: 1, spouse: 'p19' }),
  p10: P('Trần Thị Ngọc', 'f', 1985, { fatherId: 'p03', motherId: 'p04', order: 2, spouse: 'p11' }),
  p11: P('Võ Minh Quân', 'm', 1983, { spouse: 'p10' }),
  p12: P('Trần Đức Anh', 'm', 1979, { fatherId: 'p05', motherId: 'p06', order: 1, spouse: 'p13' }),
  p13: P('Lý Thị Hương', 'f', 1981, { spouse: 'p12' }),
  p14: P('Trần Minh Tuấn', 'm', 1984, { fatherId: 'p05', motherId: 'p06', order: 2 }),
  p15_co: P('Đỗ Thị Linh', 'f', 1983, { fatherId: 'p08', motherId: 'p07', order: 1 }),
  // Đời 4
  p15: P('Trần Gia Huy', 'm', 2010, { fatherId: 'p09', motherId: 'p19', order: 1 }),
  p16: P('Trần Bảo Ngọc', 'f', 2014, { fatherId: 'p09', motherId: 'p19', order: 2 }),
  p17: P('Võ Gia Khang', 'm', 2012, { fatherId: 'p11', motherId: 'p10' }),
  p18: P('Trần Khánh An', 'f', 2008, { fatherId: 'p12', motherId: 'p13' }),
  // Họ Hoàng, nhà ngoại của Gia Huy
  p20: P('Hoàng Văn Sơn', 'm', 1955, { spouse: 'p21' }),
  p21: P('Bùi Thị Tâm', 'f', 1958, { spouse: 'p20' }),
  p22: P('Hoàng Văn Nam', 'm', 1980, { fatherId: 'p20', motherId: 'p21', order: 1, spouse: 'p23' }),
  p23: P('Đặng Thị Yến', 'f', 1982, { spouse: 'p22' }),
  p19: P('Hoàng Thị Thu', 'f', 1984, { fatherId: 'p20', motherId: 'p21', order: 2, spouse: 'p09' }),
  p24: P('Hoàng Thị Thảo', 'f', 1988, {
    fatherId: 'p20',
    motherId: 'p21',
    order: 3,
    spouse: 'p25',
  }),
  p25: P('Phan Văn Khoa', 'm', 1987, { spouse: 'p24' }),
};

export const DEMO_FAMILY: Family = {
  meta: { name: 'Gia phả mẫu · Họ Trần', owner: '', createdAt: 0 },
  admins: {},
  people: DEMO_PEOPLE,
};
