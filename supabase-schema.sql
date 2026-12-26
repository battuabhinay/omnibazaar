-- ==============================================================================
-- OMNIBAZAAR HYPERLOCAL QUICK-COMMERCE MARKETPLACE
-- PRODUCTION-GRADE SUPABASE POSTGRESQL SCHEMA (30 TABLES) WITH RLS & INDEXES
-- ==============================================================================

-- Enable UUID extension & PostGIS for geospatial distance calculations
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ------------------------------------------------------------------------------
-- 1. USERS TABLE (Central Identity & Role-Based Access)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_user_id UUID UNIQUE, -- References auth.users(id) in Supabase Auth
    phone VARCHAR(20) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) UNIQUE,
    role VARCHAR(30) NOT NULL CHECK (role IN ('customer', 'supplier', 'delivery', 'admin')),
    avatar_url TEXT,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending_kyc')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. CUSTOMER PROFILES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    preferred_language VARCHAR(10) DEFAULT 'en',
    loyalty_points INT DEFAULT 0,
    total_orders_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. SUPPLIER PROFILES (Local Neighborhood Dark Stores / Merchant Shops)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    shop_name VARCHAR(200) NOT NULL,
    owner_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(255),
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pin_code VARCHAR(10) NOT NULL,
    lat NUMERIC(10, 7) NOT NULL,
    lng NUMERIC(10, 7) NOT NULL,
    delivery_radius_km NUMERIC(5, 2) DEFAULT 5.0,
    is_open BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    rating NUMERIC(3, 2) DEFAULT 4.80,
    total_ratings INT DEFAULT 0,
    fssai_number VARCHAR(50), -- Legal compliance
    gstin_number VARCHAR(50), -- Tax compliance
    trade_license_number VARCHAR(50),
    preparation_time_mins INT DEFAULT 5,
    banner_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. DELIVERY PARTNERS (Riders Fleet)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.delivery_partners (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    vehicle_type VARCHAR(30) NOT NULL CHECK (vehicle_type IN ('ev_scooter', 'bike', 'bicycle')),
    vehicle_number VARCHAR(30) NOT NULL,
    driving_license VARCHAR(50) NOT NULL,
    aadhaar_number VARCHAR(30) NOT NULL,
    is_online BOOLEAN DEFAULT false,
    is_verified BOOLEAN DEFAULT false,
    active_order_id UUID,
    current_lat NUMERIC(10, 7),
    current_lng NUMERIC(10, 7),
    total_deliveries INT DEFAULT 0,
    pending_balance NUMERIC(10, 2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. SUPPLIER DOCUMENTS (Legal Verification Artifacts)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    supplier_id UUID NOT NULL REFERENCES public.supplier_profiles(id) ON DELETE CASCADE,
    document_type VARCHAR(50) NOT NULL CHECK (document_type IN ('fssai_certificate', 'gst_certificate', 'trade_license', 'pan_card', 'cancelled_cheque')),
    document_url TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
    verified_at TIMESTAMPTZ,
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. CATEGORIES (The 20 Mandatory Marketplace Categories)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL UNIQUE,
    icon_name VARCHAR(60),
    image_url TEXT,
    is_active BOOLEAN DEFAULT true,
    display_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. SUBCATEGORIES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subcategories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 8. PRODUCTS (Master Catalog of Hyperlocal Items)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    subcategory_id UUID REFERENCES public.subcategories(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    brand VARCHAR(100) NOT NULL,
    description TEXT,
    unit VARCHAR(40) NOT NULL, -- e.g. "500 g", "1 kg", "1 pack"
    net_quantity VARCHAR(40),
    mrp NUMERIC(10, 2) NOT NULL,
    price NUMERIC(10, 2) NOT NULL,
    fssai_license VARCHAR(60),
    country_of_origin VARCHAR(60) DEFAULT 'India',
    is_active BOOLEAN DEFAULT true,
    is_approved BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 9. PRODUCT IMAGES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_images (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    sort_order INT DEFAULT 0
);

-- ------------------------------------------------------------------------------
-- 10. SUPPLIER INVENTORY (Per-Store Stock & Pricing Overrides)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    supplier_id UUID NOT NULL REFERENCES public.supplier_profiles(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    available_stock INT NOT NULL DEFAULT 0 CHECK (available_stock >= 0),
    reserved_stock INT NOT NULL DEFAULT 0 CHECK (reserved_stock >= 0),
    custom_price NUMERIC(10, 2),
    is_available BOOLEAN DEFAULT true,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(supplier_id, product_id)
);

-- ------------------------------------------------------------------------------
-- 11. CUSTOMER ADDRESSES
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_addresses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    label VARCHAR(30) DEFAULT 'Home' CHECK (label IN ('Home', 'Work', 'Other')),
    recipient_name VARCHAR(120) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    address_line1 TEXT NOT NULL,
    address_line2 TEXT,
    landmark VARCHAR(120),
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pin_code VARCHAR(10) NOT NULL,
    lat NUMERIC(10, 7) NOT NULL,
    lng NUMERIC(10, 7) NOT NULL,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 12. CARTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.carts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 13. CART ITEMS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cart_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    supplier_id UUID NOT NULL REFERENCES public.supplier_profiles(id) ON DELETE CASCADE,
    quantity INT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(cart_id, product_id, supplier_id)
);

-- ------------------------------------------------------------------------------
-- 14. ORDERS (The 15 Discrete Lifecycle States)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_number VARCHAR(40) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    supplier_id UUID NOT NULL REFERENCES public.supplier_profiles(id) ON DELETE RESTRICT,
    delivery_partner_id UUID REFERENCES public.delivery_partners(id) ON DELETE SET NULL,
    delivery_address_json JSONB NOT NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN (
        'Payment Pending',
        'Payment Successful',
        'Awaiting Supplier Acceptance',
        'Supplier Accepted',
        'Supplier Rejected',
        'Preparing',
        'Packed',
        'Rider Assigned',
        'Picked Up',
        'Out for Delivery',
        'Delivered',
        'Cancellation Requested',
        'Cancelled',
        'Refund Pending',
        'Refund Completed'
    )),
    subtotal NUMERIC(10, 2) NOT NULL,
    delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 20.00, -- Strict ₹20 rule
    discount NUMERIC(10, 2) DEFAULT 0.00,
    total_amount NUMERIC(10, 2) NOT NULL, -- subtotal + 20
    delivery_otp VARCHAR(6) NOT NULL, -- 4-digit PIN for delivery completion
    payment_id VARCHAR(100),
    payment_method VARCHAR(30) DEFAULT 'razorpay_upi',
    distance_km NUMERIC(5, 2) DEFAULT 1.2,
    estimated_delivery_mins INT DEFAULT 8,
    delivery_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 15. ORDER ITEMS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    product_name VARCHAR(255) NOT NULL,
    unit VARCHAR(40),
    unit_price NUMERIC(10, 2) NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    total_price NUMERIC(10, 2) NOT NULL,
    image_url TEXT
);

-- ------------------------------------------------------------------------------
-- 16. PAYMENTS (Razorpay Strict Prepaid Only)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    razorpay_order_id VARCHAR(100) NOT NULL,
    razorpay_payment_id VARCHAR(100),
    razorpay_signature VARCHAR(255),
    amount NUMERIC(10, 2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    payment_method VARCHAR(50),
    status VARCHAR(30) NOT NULL CHECK (status IN ('created', 'authorized', 'captured', 'failed', 'refunded')),
    idempotency_key VARCHAR(120) UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 17. PAYMENT WEBHOOKS (Idempotent Webhook Log)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_webhooks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id VARCHAR(120) NOT NULL UNIQUE,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    signature_verified BOOLEAN DEFAULT false,
    processed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 18. REFUNDS (Full Refund: Product Total + ₹20 Delivery Charge)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.refunds (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    payment_id UUID REFERENCES public.payments(id) ON DELETE RESTRICT,
    amount NUMERIC(10, 2) NOT NULL, -- Full refund including ₹20 delivery fee
    reason TEXT NOT NULL,
    status VARCHAR(30) DEFAULT 'processed' CHECK (status IN ('pending', 'processed', 'failed')),
    razorpay_refund_id VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 19. DELIVERIES (Live Trip Tracking & Execution)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deliveries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
    delivery_partner_id UUID REFERENCES public.delivery_partners(id) ON DELETE RESTRICT,
    pickup_lat NUMERIC(10, 7) NOT NULL,
    pickup_lng NUMERIC(10, 7) NOT NULL,
    dropoff_lat NUMERIC(10, 7) NOT NULL,
    dropoff_lng NUMERIC(10, 7) NOT NULL,
    pickup_confirmed_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    otp_verified BOOLEAN DEFAULT false,
    status VARCHAR(30) DEFAULT 'assigned' CHECK (status IN ('assigned', 'picked_up', 'out_for_delivery', 'delivered', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 20. DELIVERY ASSIGNMENTS (Dispatch Radar Audit)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.delivery_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    delivery_id UUID NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
    delivery_partner_id UUID NOT NULL REFERENCES public.delivery_partners(id) ON DELETE CASCADE,
    status VARCHAR(30) DEFAULT 'offered' CHECK (status IN ('offered', 'accepted', 'declined', 'timed_out')),
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    responded_at TIMESTAMPTZ
);

-- ------------------------------------------------------------------------------
-- 21. RIDER EARNINGS (Strict ₹10 Per Successfully Delivered Order)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rider_earnings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    delivery_partner_id UUID NOT NULL REFERENCES public.delivery_partners(id) ON DELETE RESTRICT,
    amount NUMERIC(10, 2) NOT NULL DEFAULT 10.00, -- Exactly ₹10 on OTP delivery
    status VARCHAR(30) DEFAULT 'credited' CHECK (status IN ('credited', 'settled')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 22. SUPPLIER PENALTIES (Strict ₹20 Penalty for Post-Acceptance Stock Cancellation)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_penalties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
    supplier_id UUID NOT NULL REFERENCES public.supplier_profiles(id) ON DELETE RESTRICT,
    amount NUMERIC(10, 2) NOT NULL DEFAULT 20.00, -- Exactly ₹20 penalty
    reason TEXT NOT NULL,
    status VARCHAR(30) DEFAULT 'applied' CHECK (status IN ('applied', 'disputed', 'waived', 'settled')),
    dispute_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 23. SUPPLIER SETTLEMENTS (Payout Cycle Ledger)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.supplier_settlements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    supplier_id UUID NOT NULL REFERENCES public.supplier_profiles(id) ON DELETE RESTRICT,
    cycle_start DATE NOT NULL,
    cycle_end DATE NOT NULL,
    gross_sales NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    platform_commission NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    penalty_deductions NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    net_payout NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    payout_status VARCHAR(30) DEFAULT 'pending' CHECK (payout_status IN ('pending', 'processing', 'settled')),
    settled_at TIMESTAMPTZ,
    bank_reference VARCHAR(100)
);

-- ------------------------------------------------------------------------------
-- 24. PLATFORM TRANSACTIONS (Reconciliation Ledger)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    transaction_type VARCHAR(50) NOT NULL CHECK (transaction_type IN ('delivery_revenue_share', 'supplier_commission', 'penalty_income', 'refund_expense', 'payment_gateway_fee')),
    credit NUMERIC(10, 2) DEFAULT 0.00,
    debit NUMERIC(10, 2) DEFAULT 0.00,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 25. REVIEWS & RATINGS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    supplier_id UUID REFERENCES public.supplier_profiles(id) ON DELETE SET NULL,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 26. COMPLAINTS & GRIEVANCE REDRESSAL (Consumer Protection Rules 2020)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.complaints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('late_delivery', 'damaged_item', 'missing_item', 'supplier_issue', 'payment_refund', 'other')),
    subject VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(30) DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'rejected')),
    resolution_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 27. NOTIFICATIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role VARCHAR(30) NOT NULL,
    title VARCHAR(150) NOT NULL,
    body TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false,
    payload JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 28. PROMOTIONAL BANNERS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.promotional_banners (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(150) NOT NULL,
    subtitle VARCHAR(255),
    image_url TEXT NOT NULL,
    badge_text VARCHAR(50),
    link_type VARCHAR(30) DEFAULT 'category',
    link_value VARCHAR(100),
    is_active BOOLEAN DEFAULT true,
    display_order INT DEFAULT 0
);

-- ------------------------------------------------------------------------------
-- 29. SERVICE AREAS (Hyperlocal Operational Hubs)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_areas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pin_code VARCHAR(10) NOT NULL,
    center_lat NUMERIC(10, 7) NOT NULL,
    center_lng NUMERIC(10, 7) NOT NULL,
    radius_km NUMERIC(5, 2) DEFAULT 5.0,
    is_active BOOLEAN DEFAULT true,
    max_delivery_mins INT DEFAULT 10
);

-- ------------------------------------------------------------------------------
-- 30. AUDIT LOGS (Compliance & Security Trail)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    actor_role VARCHAR(30) NOT NULL,
    action VARCHAR(100) NOT NULL,
    target_table VARCHAR(100),
    target_id VARCHAR(100),
    details JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- INDEXES FOR FREQUENTLY QUERIED DATA & PERFORMANCE
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_supplier_inventory_supp ON public.supplier_inventory(supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_inventory_prod ON public.supplier_inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_supplier ON public.orders(supplier_id);
CREATE INDEX IF NOT EXISTS idx_orders_rider ON public.orders(delivery_partner_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_idempotency ON public.payments(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_rider_earnings_rider ON public.rider_earnings(delivery_partner_id);
CREATE INDEX IF NOT EXISTS idx_supplier_penalties_supp ON public.supplier_penalties(supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_profiles_geo ON public.supplier_profiles(lat, lng);

-- ==============================================================================
-- SUPABASE ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_penalties ENABLE ROW LEVEL SECURITY;

-- 1. Users can read and update their own user record
CREATE POLICY users_self ON public.users
    FOR ALL USING (auth.uid() = auth_user_id);

-- 2. Customer can only manage their own addresses
CREATE POLICY addresses_owner ON public.customer_addresses
    FOR ALL USING (user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()));

-- 3. Orders: Customers see their own, Suppliers see shop orders, Riders see assigned
CREATE POLICY orders_customer_view ON public.orders
    FOR SELECT USING (user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid()));

CREATE POLICY orders_supplier_view ON public.orders
    FOR SELECT USING (supplier_id IN (SELECT id FROM public.supplier_profiles WHERE user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid())));

CREATE POLICY orders_rider_view ON public.orders
    FOR SELECT USING (delivery_partner_id IN (SELECT id FROM public.delivery_partners WHERE user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid())));

-- 4. Rider Earnings: Delivery partner can only see their own ₹10 ledger
CREATE POLICY rider_earnings_self ON public.rider_earnings
    FOR SELECT USING (delivery_partner_id IN (SELECT id FROM public.delivery_partners WHERE user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid())));

-- 5. Supplier Penalties: Supplier can see and dispute their own ₹20 penalties
CREATE POLICY supplier_penalties_self ON public.supplier_penalties
    FOR SELECT USING (supplier_id IN (SELECT id FROM public.supplier_profiles WHERE user_id IN (SELECT id FROM public.users WHERE auth_user_id = auth.uid())));

-- 6. Products & Categories: Globally readable by all authenticated or anonymous customers
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY categories_public_read ON public.categories FOR SELECT USING (true);
CREATE POLICY products_public_read ON public.products FOR SELECT USING (is_active = true);

-- 7. Backend Server State Table (accessed exclusively via service_role on backend)
CREATE TABLE IF NOT EXISTS public.swiftbazaar_state (
    id TEXT PRIMARY KEY,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.swiftbazaar_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.swiftbazaar_state FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.swiftbazaar_state TO service_role;

