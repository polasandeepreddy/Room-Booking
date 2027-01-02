/**
 * Firestore data model (see firestore.rules for who may read/write what).
 *
 * settings/public      SiteSettings — readable by everyone, editable by admins
 * admins/{uid}         AdminProfile — one per admin login
 * bookings/{id}        Booking      — guest details, readable by admins only
 * holds/{room_booking} Hold         — exact times a booking occupies a room; public, no personal data.
 * locks/{room}                      — rewritten with every new hold, so two bookings for the
 *                                     same room at the same moment collide and only one wins.
 */

export type RoomId = 'room1' | 'room2';
export const ROOM_IDS: RoomId[] = ['room1', 'room2'];

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type GuestResponse = 'coming' | 'cant_come';

/** Choices in the "Purpose" dropdown on the guest form. */
export const PURPOSES = ['Tirumala darshan', 'Family function', 'Medical visit', 'Work', 'Other'];

export interface Booking {
  id: string;
  ref: string; // short code shown to guests, e.g. "K3F9QZ"
  guestName: string;
  mobile: string;
  email: string;
  guests: number;
  checkInDate: string; // YYYY-MM-DD (India time)
  checkInTime: string; // HH:mm
  checkOutDate: string;
  checkOutTime: string;
  nights: string[]; // dates the rooms are held for
  rooms: RoomId[];
  purpose?: string; // one of PURPOSES (missing on older bookings)
  note?: string;
  status: BookingStatus;
  token?: string; // secret used by the "I'm coming / I can't come" links
  createdAt?: any;
  decidedBy?: { uid: string; name: string } | null;
  decidedAt?: any;
  rejectReason?: string;
  cancelledBy?: 'guest' | 'admin' | null;
  cancelReason?: string;
  cancelledAt?: any;
  guestResponse?: GuestResponse | null;
  respondedAt?: any;
  /** Written only by the notifier job — which messages have gone out. */
  notify?: Record<string, unknown>;
  /** Set when an admin overrides the automatic room allocation. */
  allocation?: Allocation | null;
  /** What the automatic (devotee-count) logic chose, kept so an override can be undone. */
  autoRooms?: RoomId[];
}

/**
 * Admin override of the automatic allocation.
 *   auto   — automatic, based on the number of devotees (the default)
 *   flat   — entire flat (both bedrooms)
 *   one    — only one specific bedroom, even for a large group (e.g. VIP visit)
 *   rooms  — a hand-picked set of bedrooms
 *   custom — a named area (e.g. "Hall + Bedroom 1"), blocking the chosen bedrooms
 * `Booking.rooms` always holds the FINAL bedrooms, so availability, the
 * calendar and the emails all follow the override automatically.
 */
export type AllocationMode = 'auto' | 'flat' | 'one' | 'rooms' | 'custom';

export interface Allocation {
  mode: AllocationMode;
  label?: string | null;
  by?: { uid: string; name: string };
  at?: any;
}

export function roomsText(rooms: RoomId[], s: Pick<SiteSettings, 'roomNames'>): string {
  if (rooms.length === 0) return 'No bedroom';
  if (rooms.length >= ROOM_IDS.length) return 'Entire flat (both bedrooms)';
  return rooms.map((r) => s.roomNames[r] || r).join(' + ');
}

/** The final allocated room/area, as shown to admins and in emails. */
export function allocationLabel(b: Pick<Booking, 'rooms' | 'allocation'>, s: Pick<SiteSettings, 'roomNames'>): string {
  const label = b.allocation?.mode === 'custom' ? (b.allocation.label || '').trim() : '';
  if (label) return b.rooms.length ? `${label} (${roomsText(b.rooms, s)})` : label;
  return roomsText(b.rooms, s);
}

export interface Hold {
  bookingId: string;
  room: RoomId;
  start: string; // check-in, "YYYY-MM-DDTHH:mm" (India time)
  end: string; // check-out, without the cleaning buffer
}

export interface AdminProfile {
  uid: string;
  name: string;
  email: string;
  role: 'owner' | 'admin';
  notify: boolean; // receive emails for new requests and cancellations
  mustChangePassword?: boolean; // still on the temporary password they were given
}

export interface SiteSettings {
  propertyName: string;
  tagline: string;
  address: string;
  mapUrl: string;
  contactPhone: string;
  contactEmail: string;
  defaultCheckInTime: string;
  defaultCheckOutTime: string;
  /** Groups up to this size get one bedroom; bigger groups get the whole flat. */
  oneRoomMaxGuests: number;
  maxGuests: number;
  maxNights: number;
  bookingWindowDays: number;
  roomNames: Record<RoomId, string>;
  houseRules: string[];
  /** Photo URLs for the guest page (first one is the big hero image). */
  photos: string[];
  amenities: string[];
  donation: {
    enabled: boolean;
    upiId: string;
    payeeName: string;
    note: string;
  };
}

export const DEFAULT_SETTINGS: SiteSettings = {
  propertyName: 'Tirupati Flat',
  tagline: 'A peaceful stay for devotees visiting Tirumala',
  address: 'Tirupati, Andhra Pradesh',
  mapUrl: '',
  contactPhone: '',
  contactEmail: '',
  defaultCheckInTime: '12:00',
  defaultCheckOutTime: '11:00',
  oneRoomMaxGuests: 6,
  maxGuests: 12,
  maxNights: 31,
  bookingWindowDays: 90,
  roomNames: { room1: 'Bedroom 1', room2: 'Bedroom 2' },
  houseRules: [
    'Please keep the flat clean and switch off lights, fans and AC when you leave.',
    'No smoking, alcohol or non-vegetarian food inside the flat.',
    'Lock the door and return the key as instructed by the host.',
  ],
  photos: [
    'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1800&q=80',
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
  ],
  amenities: ['Two bedrooms with double beds', 'Hot water', 'Clean linen & pillows', 'Drinking water', 'Kitchen', 'Fans & AC'],
  donation: {
    enabled: false,
    upiId: '',
    payeeName: '',
    note: 'If you wish, you can contribute towards room maintenance — cleaning, electricity, water, repairs and linen. Every contribution, big or small, is optional.',
  },
};

export function mergeSettings(raw: Partial<SiteSettings> | undefined | null): SiteSettings {
  const r = raw || {};
  return {
    ...DEFAULT_SETTINGS,
    ...r,
    roomNames: { ...DEFAULT_SETTINGS.roomNames, ...(r.roomNames || {}) },
    donation: { ...DEFAULT_SETTINGS.donation, ...(r.donation || {}) },
    houseRules: Array.isArray(r.houseRules) ? r.houseRules : DEFAULT_SETTINGS.houseRules,
    photos: Array.isArray(r.photos) && r.photos.length ? r.photos : DEFAULT_SETTINGS.photos,
    amenities: Array.isArray(r.amenities) ? r.amenities : DEFAULT_SETTINGS.amenities,
  };
}
