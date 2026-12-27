export interface Merchant {
  name: string
  /** Plaid's detailed category code. */
  pfc: string
  subcategory?: string
}

const m = (name: string, pfc: string, subcategory?: string): Merchant => ({ name, pfc, subcategory })

/** Everyone the sample person pays or is paid by. All made up. */
export const MERCHANTS = {
  employer: m('Brightside Studio', 'INCOME_SALARY', 'Paycheck'),
  interest: m('Tidewell Interest', 'INCOME_INTEREST_EARNED', 'Interest'),
  contribution: m('Contribution from Tidewell Bank', 'TRANSFER_IN_INVESTMENT_AND_RETIREMENT_FUNDS'),

  rent: m('Maple Court Apartments', 'RENT_AND_UTILITIES_RENT', 'Rent'),
  electric: m('Citywide Electric', 'RENT_AND_UTILITIES_GAS_AND_ELECTRICITY', 'Electric'),
  internet: m('Fiberline Internet', 'RENT_AND_UTILITIES_INTERNET_AND_CABLE', 'Internet'),
  phone: m('Clearcall Mobile', 'RENT_AND_UTILITIES_TELEPHONE', 'Phone'),
  insurance: m('Shieldwell Insurance', 'GENERAL_SERVICES_INSURANCE', 'Insurance'),
  gym: m('Ironleaf Gym', 'PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS', 'Gym'),
  salon: m('Copper Comb Salon', 'PERSONAL_CARE_HAIR_AND_BEAUTY', 'Hair'),
  streaming: m('Streamly', 'ENTERTAINMENT_TV_AND_MOVIES', 'Streaming'),
  music: m('Tunewave', 'ENTERTAINMENT_MUSIC_AND_AUDIO', 'Streaming'),

  market: m('Greenleaf Market', 'FOOD_AND_DRINK_GROCERIES', 'Groceries'),
  pantry: m('Corner Pantry', 'FOOD_AND_DRINK_GROCERIES', 'Groceries'),
  coffee: m('Kettle & Crumb', 'FOOD_AND_DRINK_COFFEE', 'Coffee'),
  coffeeCart: m('Little Finch Coffee', 'FOOD_AND_DRINK_COFFEE', 'Coffee'),
  noodles: m('Lantern Noodle House', 'FOOD_AND_DRINK_RESTAURANTS', 'Restaurants'),
  tacos: m('Casa Verde Taqueria', 'FOOD_AND_DRINK_RESTAURANTS', 'Restaurants'),
  diner: m('Sunny Side Diner', 'FOOD_AND_DRINK_RESTAURANTS', 'Restaurants'),
  salad: m('Fern & Fork', 'FOOD_AND_DRINK_RESTAURANTS', 'Restaurants'),
  delivery: m('DashBite', 'FOOD_AND_DRINK_FOOD_DELIVERY_SERVICES', 'Restaurants'),

  transit: m('Metro Transit', 'TRANSPORTATION_PUBLIC_TRANSIT', 'Transit'),
  rideshare: m('Hopride', 'TRANSPORTATION_TAXIS_AND_RIDE_SHARES', 'Rideshare'),
  goods: m('Everyday Goods', 'GENERAL_MERCHANDISE_SUPERSTORES'),
  clothes: m('Threadline', 'GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES', 'Clothing'),
  electronics: m('Pixel & Volt', 'GENERAL_MERCHANDISE_ELECTRONICS', 'Electronics'),
  books: m('Paper Lantern Books', 'GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS'),
  gifts: m('Wren & Ribbon Gifts', 'GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES'),
  pharmacy: m('Wellspring Pharmacy', 'MEDICAL_PHARMACIES_AND_SUPPLEMENTS', 'Pharmacy'),
  dentist: m('Bright Molar Dental', 'MEDICAL_DENTAL_CARE', 'Dental'),
  cinema: m('Orpheum Cinema', 'ENTERTAINMENT_TV_AND_MOVIES', 'Events'),
  concert: m('Glasshouse Live', 'ENTERTAINMENT_OTHER_ENTERTAINMENT', 'Events'),
  furniture: m('Oak & Linen Home', 'HOME_IMPROVEMENT_FURNITURE', 'Furniture'),
  hardware: m('Handy Corner Hardware', 'HOME_IMPROVEMENT_HARDWARE', 'Repairs'),

  airline: m('Skylark Air', 'TRAVEL_FLIGHTS', 'Flights'),
  hotel: m('Pinecrest Inn', 'TRAVEL_LODGING', 'Hotels'),
  bakery: m('Rosewater Bakery', 'FOOD_AND_DRINK_COFFEE', 'Coffee'),
  grill: m('Cedar Street Grill', 'FOOD_AND_DRINK_RESTAURANTS', 'Restaurants'),
  bikes: m('Wheelhouse Bike Rentals', 'TRAVEL_OTHER_TRAVEL', 'Vacation'),
  museum: m('Riverside Museum', 'ENTERTAINMENT_SPORTING_EVENTS_AMUSEMENT_PARKS_AND_MUSEUMS', 'Events'),
} as const satisfies Record<string, Merchant>
