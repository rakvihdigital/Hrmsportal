-- =============================================================================
-- Full Sales CRM Upgrade for Rakvih HRMS/CRM Portal
-- Run this entire script once in your Supabase SQL Editor.
-- Safe to re-run (uses CREATE TABLE IF NOT EXISTS and ADD COLUMN IF NOT EXISTS).
-- =============================================================================

-- 1. PRODUCTS CATALOG TABLE
CREATE TABLE IF NOT EXISTS public.sales_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  product_code text,
  category text,
  manufacturer text,
  vendor_id uuid REFERENCES public.sales_accounts(id) ON DELETE SET NULL,
  unit_price numeric(12, 2) NOT NULL DEFAULT 0,
  tax_percent numeric(5, 2) NOT NULL DEFAULT 18,
  usage_unit text DEFAULT 'Unit',
  qty_in_stock integer NOT NULL DEFAULT 0,
  qty_ordered integer NOT NULL DEFAULT 0,
  reorder_level integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  owner text,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. LEADS — Standard Fields
ALTER TABLE public.sales_leads
  ADD COLUMN IF NOT EXISTS salutation text,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS industry text,
  ADD COLUMN IF NOT EXISTS annual_revenue numeric(14, 2),
  ADD COLUMN IF NOT EXISTS employees integer,
  ADD COLUMN IF NOT EXISTS rating text,
  ADD COLUMN IF NOT EXISTS mobile text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS address text;

-- 3. CONTACTS — Standard Fields
ALTER TABLE public.sales_contacts
  ADD COLUMN IF NOT EXISTS salutation text,
  ADD COLUMN IF NOT EXISTS owner text,
  ADD COLUMN IF NOT EXISTS department text,
  ADD COLUMN IF NOT EXISTS mobile text,
  ADD COLUMN IF NOT EXISTS secondary_email text,
  ADD COLUMN IF NOT EXISTS lead_source text,
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS mailing_address text;

-- 4. ACCOUNTS — Standard Fields
ALTER TABLE public.sales_accounts
  ADD COLUMN IF NOT EXISTS owner text,
  ADD COLUMN IF NOT EXISTS account_type text,
  ADD COLUMN IF NOT EXISTS account_number text,
  ADD COLUMN IF NOT EXISTS rating text,
  ADD COLUMN IF NOT EXISTS employees integer,
  ADD COLUMN IF NOT EXISTS annual_revenue numeric(14, 2),
  ADD COLUMN IF NOT EXISTS gst_number text,
  ADD COLUMN IF NOT EXISTS shipping_address text;

-- 5. DEALS — Standard Fields
ALTER TABLE public.sales_deals
  ADD COLUMN IF NOT EXISTS deal_type text,
  ADD COLUMN IF NOT EXISTS lead_source text,
  ADD COLUMN IF NOT EXISTS next_step text;

-- 6. PURCHASE ITEMS — Standard Fields + Itemized Billing
ALTER TABLE public.sales_purchase_orders
  ADD COLUMN IF NOT EXISTS owner text,
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.sales_contacts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS requisition_no text,
  ADD COLUMN IF NOT EXISTS tracking_number text,
  ADD COLUMN IF NOT EXISTS carrier text,
  ADD COLUMN IF NOT EXISTS payment_terms text,
  ADD COLUMN IF NOT EXISTS billing_address text,
  ADD COLUMN IF NOT EXISTS shipping_address text,
  ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS terms_conditions text;

-- 7. INVOICES — Standard Fields + Itemized Billing
ALTER TABLE public.sales_invoices
  ADD COLUMN IF NOT EXISTS owner text,
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS deal_id uuid REFERENCES public.sales_deals(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS purchase_order_id uuid REFERENCES public.sales_purchase_orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_terms text,
  ADD COLUMN IF NOT EXISTS billing_address text,
  ADD COLUMN IF NOT EXISTS shipping_address text,
  ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS subtotal numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS terms_conditions text;
