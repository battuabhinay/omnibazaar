export type UserRole = 'customer' | 'supplier' | 'delivery' | 'admin';

export type OrderStatus =
  | 'Payment Pending'
  | 'Payment Successful'
  | 'Awaiting Supplier Acceptance'
  | 'Supplier Accepted'
  | 'Supplier Rejected'
  | 'Preparing'
  | 'Packed'
  | 'Rider Assigned'
  | 'Picked Up'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancellation Requested'
  | 'Cancelled'
  | 'Refund Pending'
  | 'Refund Completed';

export interface User {
  id: string;
  role: UserRole;
  phone: string;
  fullName: string;
  email?: string;
  avatarUrl?: string;
  createdAt: string;
  status: 'active' | 'suspended';
}

export interface CustomerAddress {
  id: string;
  userId: string;
  label: 'Home' | 'Work' | 'Other';
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  city: string;
  state: string;
  pinCode: string;
  lat: number;
  lng: number;
  isDefault: boolean;
}

export interface SupplierProfile {
  id: string;
  userId: string;
  shopName: string;
  ownerName: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  lat: number;
  lng: number;
  deliveryRadiusKm: number;
  isOpen: boolean;
  isVerified: boolean;
  rating: number;
  totalRatings: number;
  fssaiNumber: string;
  gstinNumber: string;
  tradeLicenseNumber: string;
  preparationTimeMins: number;
  bannerUrl?: string;
  categories: string[];
  onboardingPaid?: boolean;
  onboardingPaymentId?: string;
  onboardingFeePaid?: number;
  createdAt: string;
}

export interface CustomerFavorites {
  userId: string;
  productIds: string[];
  supplierIds: string[];
}

export type RiderVerificationStatus = 'pending' | 'approved' | 'rejected';

export type GovCheckStatus =
  | 'verified'
  | 'failed'
  | 'skipped'
  | 'unconfigured'
  | 'error';

export interface GovVerificationCheck {
  key: 'driving_license' | 'vehicle_rc' | 'identity_aadhaar';
  label: string;
  platform: string;
  status: GovCheckStatus;
  detail: string;
  officialUrl: string;
  referenceId?: string;
}

export interface GovVerificationSummary {
  configured: boolean;
  provider: string;
  overallStatus: 'approved' | 'rejected' | 'pending_manual';
  checkedAt: string;
  summary: string;
  checks: GovVerificationCheck[];
}

export interface DeliveryPartner {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  vehicleType: 'ev_scooter' | 'bike' | 'bicycle';
  vehicleNumber: string;
  drivingLicense: string;
  aadhaarNumber: string;
  isOnline: boolean;
  isVerified: boolean;
  verificationStatus?: RiderVerificationStatus;
  verificationNotes?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  resubmittedAt?: string;
  govVerification?: GovVerificationSummary;
  activeOrderId?: string | null;
  currentLat: number;
  currentLng: number;
  totalDeliveries: number;
  pendingBalance: number;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  iconName: string;
  imageUrl?: string;
  isActive: boolean;
  displayOrder: number;
  subcategories: string[];
  bgColor?: string;
  textColor?: string;
  borderColor?: string;
  buttonSize?: 'sm' | 'md' | 'lg';
  discountText?: string;
  discountBgColor?: string;
}

export interface Product {
  id: string;
  categoryId: string;
  subcategoryId?: string;
  name: string;
  brand: string;
  description: string;
  imageUrls: string[];
  mrp: number;
  price: number;
  unit: string; // e.g. "500g", "1 kg", "1 L", "1 pack"
  netQuantity: string;
  fssaiLicense?: string;
  barcode?: string;
  ingredients?: string | null;
  nutrition?: {
    energyKcal?: number | null;
    proteinG?: number | null;
    carbsG?: number | null;
    fatG?: number | null;
  } | null;
  sourceAttribution?: string;
  countryOfOrigin: string;
  isActive: boolean;
  isApproved: boolean;
  supplierId: string;
  availableStock: number;
  reservedStock?: number;
  createdAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  supplierId: string;
  quantity: number;
  product: Product;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  imageUrl: string;
  unit: string;
  supplierId?: string;
  supplierName?: string;
}

export interface OrderPickupStop {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierPhone: string;
  supplierAddress: string;
  supplierLat: number;
  supplierLng: number;
  isPrimary: boolean;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    unit: string;
  }>;
  subtotal: number;
  status: 'pending' | 'picked_up';
  pickedUpAt?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  supplierId: string;
  supplierName: string;
  supplierPhone: string;
  supplierAddress: string;
  supplierLat: number;
  supplierLng: number;
  deliveryPartnerId?: string | null;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  deliveryPartnerVehicle?: string;
  deliveryAddress: CustomerAddress;
  items?: OrderItem[];
  pickupStops?: OrderPickupStop[];
  status: OrderStatus;
  subtotal: number;
  deliveryFee: number; // Always ₹20
  discount: number;
  totalAmount: number;
  paymentId: string;
  paymentMethod: 'upi' | 'card' | 'netbanking';
  paymentStatus: 'authorized' | 'captured' | 'refunded';
  deliveryOtp: string; // 4-digit PIN for completion
  deliveryNotes?: string;
  distanceKm: number;
  estimatedDeliveryMins: number;
  timeline: Array<{
    status: OrderStatus;
    timestamp: string;
    note?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface RiderEarning {
  id: string;
  orderId: string;
  deliveryPartnerId: string;
  amount: number; // ₹10
  status: 'credited' | 'settled';
  orderNumber: string;
  createdAt: string;
}

export interface SupplierPenalty {
  id: string;
  orderId: string;
  supplierId: string;
  orderNumber: string;
  amount: number; // ₹20
  reason: string;
  status: 'applied' | 'disputed' | 'waived' | 'settled';
  disputeReason?: string;
  createdAt: string;
}

export interface SupplierSettlement {
  id: string;
  supplierId: string;
  cycleStart: string;
  cycleEnd: string;
  grossSales: number;
  platformCommission: number;
  penaltyDeductions: number;
  netPayout: number;
  payoutStatus: 'pending' | 'settled';
  settledAt?: string;
}

export interface CustomerComplaint {
  id: string;
  userId: string;
  userName: string;
  orderId?: string;
  orderNumber?: string;
  category: 'late_delivery' | 'damaged_item' | 'missing_item' | 'supplier_issue' | 'payment_refund' | 'other';
  subject: string;
  message: string;
  status: 'open' | 'under_review' | 'resolved' | 'rejected';
  resolutionNotes?: string;
  createdAt: string;
}

export interface ServiceArea {
  id: string;
  name: string;
  city: string;
  state: string;
  pinCode: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  isActive: boolean;
  maxDeliveryMins: number;
}

export interface HeroTemplateSlide {
  id: string;
  label: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  categoryId: string | null;
  isActive: boolean;
  displayOrder: number;
  bgColor?: string;
  eyebrowColor?: string;
  textColor?: string;
  ctaBgColor?: string;
  ctaTextColor?: string;
  discountText?: string;
  discountBgColor?: string;
}

export interface StorefrontConfig {
  brandName: string;
  mainBannerImageUrl?: string;
  showMainBanner?: boolean;
  allEssentialsImageUrl: string;
  deliveryPromiseText: string;
  footerBrandText: string;
  heroSlides: HeroTemplateSlide[];
  supportPhone?: string;
  supportTollFree?: string;
  supportEmail?: string;
  supportAddress?: string;
  supportHours?: string;
}

