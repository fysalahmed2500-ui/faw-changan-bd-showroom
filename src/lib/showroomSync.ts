import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { VEHICLES } from '../data/vehicles.ts';
import type { BodyStyle, Brand, Vehicle } from '../types/showroom.ts';
import { OperationType, db, handleFirestoreError } from './firebase.ts';

const OWNER_STORAGE_KEY = 'opus_showroom_owner_uid';
const DEFAULT_SHOWROOM_OWNER_ID = 'Wk2e2kakqXcAHjz0DzwUlQH5FhH2';
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export type InquiryIntent = 'Test Drive' | 'Quotation' | 'Callback';

export interface RemoteShowroomMeta {
  ownerId: string;
  company: string;
  brandMode?: 'DUAL' | 'OPUS' | 'FAW';
  officerName: string;
  officerRole?: string;
  phone?: string;
  email?: string;
  address?: string;
  workshop?: string;
  showroomHeadline?: string;
  showroomSubtitle?: string;
  vehicles: Vehicle[];
}

export interface ShowroomInquiryPayload {
  id: string;
  custName: string;
  custPhone: string;
  businessType?: string;
  vehId?: string;
  vehTitle?: string;
  intent: InquiryIntent;
  notes?: string;
}

export function isValidFirestoreId(value: string): boolean {
  return VALID_ID_REGEX.test(value);
}

export function resolveShowroomOwnerId(): string | null {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const fromUrl =
      params.get('s') ||
      params.get('dealer') ||
      params.get('owner') ||
      params.get('uid');
    if (fromUrl && isValidFirestoreId(fromUrl.trim())) {
      const cleaned = fromUrl.trim();
      try {
        localStorage.setItem(OWNER_STORAGE_KEY, cleaned);
      } catch {
        // Ignore storage errors
      }
      return cleaned;
    }
  }

  const fromEnv = import.meta.env.VITE_SHOWROOM_OWNER_ID?.trim();
  if (fromEnv && isValidFirestoreId(fromEnv)) {
    return fromEnv;
  }

  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(OWNER_STORAGE_KEY)?.trim();
      if (cached && isValidFirestoreId(cached)) {
        return cached;
      }
    } catch {
      // Ignore storage errors
    }
  }

  return DEFAULT_SHOWROOM_OWNER_ID;
}

function inferBrand(rawName: string, rawModel: string): Brand {
  const combined = `${rawName} ${rawModel}`.toLowerCase();
  if (combined.includes('faw') || combined.includes('bestune')) {
    return 'FAW';
  }
  return 'Changan';
}

function inferBodyStyle(rawCat: string, rawModel: string): BodyStyle {
  const combined = `${rawCat} ${rawModel}`.toLowerCase();
  if (combined.includes('sedan') || combined.includes('alsvin') || combined.includes('b70')) {
    return 'Sedan';
  }
  if (combined.includes('cross') || combined.includes('uni-t') || combined.includes('t77')) {
    return 'Crossover';
  }
  return 'SUV';
}

function findFallbackVehicle(rawModel: string): Vehicle {
  const needle = rawModel.toLowerCase();
  return (
    VEHICLES.find(
      (v) =>
        needle.includes(v.model.toLowerCase()) ||
        v.model.toLowerCase().includes(needle),
    ) ?? VEHICLES[0]
  );
}

function mapRemoteVehicle(raw: Record<string, unknown>, idx: number): Vehicle {
  const rawName = typeof raw.name === 'string' ? raw.name.trim() : '';
  const rawModel = typeof raw.model === 'string' ? raw.model.trim() : `Model ${idx + 1}`;
  const rawCat = typeof raw.cat === 'string' ? raw.cat.trim() : 'SUV';
  const fallback = findFallbackVehicle(rawModel);

  const cashPrice = Number(raw.cashPrice) > 0 ? Number(raw.cashPrice) : fallback.offerPriceBdt;
  const disc = Number(raw.disc) >= 0 ? Number(raw.disc) : 0;
  const askPrice =
    Number(raw.askPrice) > cashPrice
      ? Number(raw.askPrice)
      : disc > 0
        ? cashPrice + disc
        : cashPrice;

  const discountPercent =
    askPrice > cashPrice
      ? Number((((askPrice - cashPrice) / askPrice) * 100).toFixed(1))
      : 0;

  const brand = inferBrand(rawName, rawModel);
  const bodyStyle = inferBodyStyle(rawCat, rawModel);
  const img =
    typeof raw.img === 'string' && raw.img.trim().length > 0
      ? raw.img.trim()
      : fallback.image;

  const rawSpecs = typeof raw.specs === 'string' ? raw.specs.trim() : '';
  const highlights = rawSpecs
    ? rawSpecs
        .split(/[•|,\n]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4)
    : fallback.highlightsEn;

  return {
    id:
      typeof raw.id === 'string' && isValidFirestoreId(raw.id)
        ? raw.id
        : `${brand.toLowerCase()}-${idx + 1}`,
    brand,
    model: rawModel,
    trim: rawCat || fallback.trim,
    bodyStyle,
    year: 2026,
    mrpBdt: askPrice,
    discountPercent,
    offerPriceBdt: cashPrice,
    image: img,
    taglineEn: rawSpecs || fallback.taglineEn,
    taglineBn: rawSpecs || fallback.taglineBn,
    highlightsEn: highlights.length > 0 ? highlights : fallback.highlightsEn,
    highlightsBn: highlights.length > 0 ? highlights : fallback.highlightsBn,
    specs: {
      engine: typeof raw.engine === 'string' && raw.engine.trim() ? raw.engine : fallback.specs.engine,
      transmission: typeof raw.trans === 'string' && raw.trans.trim() ? raw.trans : fallback.specs.transmission,
      power: typeof raw.power === 'string' && raw.power.trim() ? raw.power : fallback.specs.power,
      torque: fallback.specs.torque,
      drivetrain: fallback.specs.drivetrain,
      seating: typeof raw.seat === 'string' && raw.seat.trim() ? raw.seat : fallback.specs.seating,
      warranty: typeof raw.warranty === 'string' && raw.warranty.trim() ? raw.warranty : fallback.specs.warranty,
      fuelEconomy: fallback.specs.fuelEconomy,
    },
    defaultPaintId: fallback.defaultPaintId,
    bodyRatio: fallback.bodyRatio,
  };
}

export function subscribePublicShowroom(
  ownerId: string,
  onData: (showroom: RemoteShowroomMeta | null) => void,
  onError?: (err: Error) => void,
): () => void {
  const path = `publicShowrooms/${ownerId}`;
  const ref = doc(db, 'publicShowrooms', ownerId);

  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }

      const data = snapshot.data() as Record<string, unknown>;
      const rawVehicles = Array.isArray(data.vehicles)
        ? (data.vehicles as Record<string, unknown>[])
        : [];

      const visibleVehicles = rawVehicles
        .filter((item) => item && item.showInShowroom !== false)
        .filter((item) => {
          const text = `${String(item.name ?? '')} ${String(item.model ?? '')}`.toLowerCase();
          return (
            text.includes('faw') ||
            text.includes('bestune') ||
            text.includes('changan') ||
            text.includes('uni') ||
            text.includes('cs') ||
            text.includes('alsvin') ||
            rawVehicles.length > 0
          );
        })
        .map(mapRemoteVehicle);

      onData({
        ownerId,
        company:
          typeof data.company === 'string' && data.company.trim()
            ? data.company.trim()
            : 'Opus Motors',
        brandMode:
          data.brandMode === 'DUAL' || data.brandMode === 'OPUS' || data.brandMode === 'FAW'
            ? data.brandMode
            : 'DUAL',
        officerName:
          typeof data.officerName === 'string' ? data.officerName.trim() : 'Showroom Concierge',
        officerRole:
          typeof data.officerRole === 'string' ? data.officerRole.trim() : undefined,
        phone: typeof data.phone === 'string' ? data.phone.trim() : undefined,
        email: typeof data.email === 'string' ? data.email.trim() : undefined,
        address: typeof data.address === 'string' ? data.address.trim() : undefined,
        workshop: typeof data.workshop === 'string' ? data.workshop.trim() : undefined,
        showroomHeadline:
          typeof data.showroomHeadline === 'string' && data.showroomHeadline.trim()
            ? data.showroomHeadline.trim()
            : undefined,
        showroomSubtitle:
          typeof data.showroomSubtitle === 'string' && data.showroomSubtitle.trim()
            ? data.showroomSubtitle.trim()
            : undefined,
        vehicles: visibleVehicles.length > 0 ? visibleVehicles : VEHICLES,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function submitShowroomInquiry(
  ownerId: string,
  payload: ShowroomInquiryPayload,
): Promise<void> {
  if (!isValidFirestoreId(ownerId) || !isValidFirestoreId(payload.id)) {
    throw new Error('Invalid showroom inquiry identifier.');
  }

  const path = `publicShowrooms/${ownerId}/inquiries/${payload.id}`;
  const docPayload: Record<string, unknown> = {
    id: payload.id,
    ownerId,
    custName: payload.custName.trim().slice(0, 160),
    custPhone: payload.custPhone.trim().slice(0, 40),
    intent: payload.intent,
    createdAtStr: new Date().toISOString().slice(0, 39),
    createdAt: serverTimestamp(),
  };

  if (payload.businessType?.trim()) {
    docPayload.businessType = payload.businessType.trim().slice(0, 120);
  }
  if (payload.vehId?.trim()) {
    docPayload.vehId = payload.vehId.trim().slice(0, 128);
  }
  if (payload.vehTitle?.trim()) {
    docPayload.vehTitle = payload.vehTitle.trim().slice(0, 180);
  }
  if (payload.notes?.trim()) {
    docPayload.notes = payload.notes.trim().slice(0, 800);
  }

  try {
    await setDoc(doc(db, 'publicShowrooms', ownerId, 'inquiries', payload.id), docPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
