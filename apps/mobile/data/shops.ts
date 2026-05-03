export interface Shop {
  id: string;
  name: string;
  category: string;
  description: string;
  address: string;
  accentColor: string;
  stampTarget: number;
  programId: string;
  openHours: string;
}

export const shops: Shop[] = [
  {
    id: 'shop-1',
    name: 'Coffee House',
    category: 'Coffee',
    description: 'Specialty coffee roasted in-house. Every 10th cup is on us!',
    address: 'Vodickova 12, Prague 1',
    accentColor: '#6F4E37',
    stampTarget: 10,
    programId: 'prog-coffee-1',
    openHours: '7:00 – 19:00',
  },
  {
    id: 'shop-2',
    name: 'Artisan Bakery',
    category: 'Bakery',
    description: 'Fresh sourdough and pastries baked daily. Collect stamps for a free loaf.',
    address: 'Narodni 8, Prague 1',
    accentColor: '#D4A574',
    stampTarget: 8,
    programId: 'prog-bakery-1',
    openHours: '6:30 – 18:00',
  },
  {
    id: 'shop-3',
    name: 'Pizza Corner',
    category: 'Restaurant',
    description: 'Authentic Neapolitan pizza. Every 5th pizza is free!',
    address: 'Dlouha 33, Prague 1',
    accentColor: '#E63946',
    stampTarget: 5,
    programId: 'prog-pizza-1',
    openHours: '11:00 – 22:00',
  },
  {
    id: 'shop-4',
    name: 'Burger Joint',
    category: 'Fast Food',
    description: 'Gourmet burgers made with local ingredients. Collect 8 stamps for a free meal.',
    address: 'Vinohradska 45, Prague 2',
    accentColor: '#FF9F1C',
    stampTarget: 8,
    programId: 'prog-burger-1',
    openHours: '10:00 – 21:00',
  },
  {
    id: 'shop-5',
    name: 'Sushi Bar',
    category: 'Restaurant',
    description: 'Fresh sushi and Japanese cuisine. 12 stamps earn you a free platter.',
    address: 'Americka 15, Prague 2',
    accentColor: '#2D6A4F',
    stampTarget: 12,
    programId: 'prog-sushi-1',
    openHours: '11:30 – 22:30',
  },
  {
    id: 'shop-6',
    name: 'The Bookstore',
    category: 'Books',
    description: 'Independent bookstore with curated selections. Every 6th purchase earns a discount.',
    address: 'Karlova 2, Prague 1',
    accentColor: '#4F46E5',
    stampTarget: 6,
    programId: 'prog-books-1',
    openHours: '9:00 – 20:00',
  },
];

export function getShopById(id: string): Shop | undefined {
  return shops.find((s) => s.id === id);
}
