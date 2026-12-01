export type SalesModuleKey =
  | "leads"
  | "contacts"
  | "accounts"
  | "deals"
  | "products"
  | "forecasts"
  | "documents"
  | "purchase-orders"
  | "invoices";

export type SalesFieldType =
  | "text"
  | "email"
  | "tel"
  | "url"
  | "number"
  | "date"
  | "textarea"
  | "select"
  | "checkbox"
  | "account"
  | "contact"
  | "deal"
  | "purchase_order"
  | "line_items";

export interface SalesLineItem {
  product_id?: string;
  description: string;
  qty: number;
  unit_price: number;
  tax_percent: number;
}

export interface SalesField {
  key: string;
  label: string;
  type: SalesFieldType;
  required?: boolean;
  options?: string[];
  readOnly?: boolean;
}

export interface SalesModule {
  key: SalesModuleKey;
  title: string;
  singular: string;
  description: string;
  table: string;
  fields: SalesField[];
  columns: { key: string; label: string }[];
}

const LEAD_SOURCES = [
  "Website",
  "LinkedIn",
  "Referral",
  "Cold Call",
  "Partner",
  "Advertisement",
  "Trade Show",
  "Email Campaign",
  "Other",
];

const INDUSTRIES = [
  "Software & IT",
  "Manufacturing",
  "Healthcare",
  "Finance & Banking",
  "Retail & E-Commerce",
  "Logistics & Supply Chain",
  "Education",
  "Real Estate & Construction",
  "Renewable Energy",
  "Consulting & Services",
  "Other",
];

const PAYMENT_TERMS = ["Due on Receipt", "Net 15", "Net 30", "Net 45", "Net 60"];

export const SALES_MODULES: SalesModule[] = [
  {
    key: "leads",
    title: "Leads",
    singular: "Lead",
    description: "Capture prospective customers, source, qualification rating, and convert to deals.",
    table: "sales_leads",
    fields: [
      { key: "owner", label: "Lead owner", type: "text" },
      { key: "salutation", label: "Salutation", type: "select", options: ["Mr.", "Ms.", "Mrs.", "Dr.", "Prof."] },
      { key: "first_name", label: "First name", type: "text", required: true },
      { key: "last_name", label: "Last name", type: "text", required: true },
      { key: "company_name", label: "Company", type: "text", required: true },
      { key: "title", label: "Title / Designation", type: "text" },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "mobile", label: "Mobile", type: "tel" },
      { key: "website", label: "Website", type: "url" },
      { key: "source", label: "Lead source", type: "select", options: LEAD_SOURCES },
      { key: "status", label: "Lead status", type: "select", options: ["New", "Contacted", "Qualified", "Unqualified", "Converted"] },
      { key: "industry", label: "Industry", type: "select", options: INDUSTRIES },
      { key: "rating", label: "Rating", type: "select", options: ["Hot", "Warm", "Cold", "Acquired", "Active"] },
      { key: "annual_revenue", label: "Annual revenue (₹)", type: "number" },
      { key: "employees", label: "No. of employees", type: "number" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "notes", label: "Description / notes", type: "textarea" },
    ],
    columns: [
      { key: "first_name", label: "First name" },
      { key: "last_name", label: "Last name" },
      { key: "company_name", label: "Company" },
      { key: "email", label: "Email" },
      { key: "source", label: "Source" },
      { key: "status", label: "Status" },
    ],
  },
  {
    key: "contacts",
    title: "Contacts",
    singular: "Contact",
    description: "Manage people associated with customer accounts, vendors, and active deals.",
    table: "sales_contacts",
    fields: [
      { key: "owner", label: "Contact owner", type: "text" },
      { key: "salutation", label: "Salutation", type: "select", options: ["Mr.", "Ms.", "Mrs.", "Dr.", "Prof."] },
      { key: "first_name", label: "First name", type: "text", required: true },
      { key: "last_name", label: "Last name", type: "text", required: true },
      { key: "account_id", label: "Account name", type: "account" },
      { key: "title", label: "Job title", type: "text" },
      { key: "department", label: "Department", type: "text" },
      { key: "email", label: "Email", type: "email" },
      { key: "secondary_email", label: "Secondary email", type: "email" },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "mobile", label: "Mobile", type: "tel" },
      { key: "lead_source", label: "Lead source", type: "select", options: LEAD_SOURCES },
      { key: "date_of_birth", label: "Date of birth", type: "date" },
      { key: "mailing_address", label: "Mailing address", type: "textarea" },
      { key: "notes", label: "Description / notes", type: "textarea" },
    ],
    columns: [
      { key: "first_name", label: "First name" },
      { key: "last_name", label: "Last name" },
      { key: "account_id", label: "Account" },
      { key: "title", label: "Title" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
  },
  {
    key: "accounts",
    title: "Accounts",
    singular: "Account",
    description: "Organize company, customer, partner, and vendor accounts with billing details.",
    table: "sales_accounts",
    fields: [
      { key: "owner", label: "Account owner", type: "text" },
      { key: "name", label: "Account name", type: "text", required: true },
      { key: "account_type", label: "Account type", type: "select", options: ["Customer", "Prospect", "Vendor", "Partner", "Reseller", "Other"] },
      { key: "account_number", label: "Account number", type: "text" },
      { key: "industry", label: "Industry", type: "select", options: INDUSTRIES },
      { key: "rating", label: "Rating", type: "select", options: ["Active", "Hot", "Warm", "Cold", "Inactive"] },
      { key: "phone", label: "Phone", type: "tel" },
      { key: "email", label: "Email", type: "email" },
      { key: "website", label: "Website", type: "url" },
      { key: "gst_number", label: "GSTIN / Tax ID", type: "text" },
      { key: "employees", label: "Employees", type: "number" },
      { key: "annual_revenue", label: "Annual revenue (₹)", type: "number" },
      { key: "billing_address", label: "Billing address", type: "textarea" },
      { key: "shipping_address", label: "Shipping address", type: "textarea" },
      { key: "description", label: "Description", type: "textarea" },
    ],
    columns: [
      { key: "name", label: "Account" },
      { key: "account_type", label: "Type" },
      { key: "industry", label: "Industry" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
  },
  {
    key: "deals",
    title: "Deals",
    singular: "Deal",
    description: "Track sales opportunities, pipeline stages, closing dates, and expected revenue.",
    table: "sales_deals",
    fields: [
      { key: "owner", label: "Deal owner", type: "text" },
      { key: "name", label: "Deal name", type: "text", required: true },
      { key: "account_id", label: "Account name", type: "account" },
      { key: "contact_id", label: "Contact name", type: "contact" },
      { key: "deal_type", label: "Type", type: "select", options: ["New Business", "Existing Business", "Renewal", "Upsell"] },
      { key: "lead_source", label: "Lead source", type: "select", options: LEAD_SOURCES },
      { key: "amount", label: "Amount (₹)", type: "number" },
      { key: "stage", label: "Stage", type: "select", required: true, options: ["Qualification", "Needs Analysis", "Value Proposition", "Proposal", "Negotiation", "Closed Won", "Closed Lost"] },
      { key: "probability", label: "Probability (%)", type: "number" },
      { key: "expected_close_date", label: "Closing date", type: "date" },
      { key: "next_step", label: "Next step", type: "text" },
      { key: "notes", label: "Description / notes", type: "textarea" },
    ],
    columns: [
      { key: "name", label: "Deal" },
      { key: "account_id", label: "Account" },
      { key: "stage", label: "Stage" },
      { key: "amount", label: "Amount" },
      { key: "probability", label: "Probability" },
      { key: "expected_close_date", label: "Closing date" },
    ],
  },
  {
    key: "products",
    title: "Products",
    singular: "Product",
    description: "Maintain your product & service catalog, unit prices, tax rates, and stock levels.",
    table: "sales_products",
    fields: [
      { key: "owner", label: "Product owner", type: "text" },
      { key: "name", label: "Product name", type: "text", required: true },
      { key: "product_code", label: "Product code / SKU", type: "text" },
      { key: "category", label: "Product category", type: "select", options: ["Software", "Hardware", "Subscription", "Consulting", "Support & AMC", "Training", "Other"] },
      { key: "manufacturer", label: "Manufacturer / Brand", type: "text" },
      { key: "vendor_id", label: "Vendor name", type: "account" },
      { key: "unit_price", label: "Unit price (₹)", type: "number", required: true },
      { key: "tax_percent", label: "Default Tax / GST (%)", type: "number" },
      { key: "usage_unit", label: "Usage unit", type: "select", options: ["Unit", "Box", "Hours", "Days", "License", "Month", "Year", "Project"] },
      { key: "qty_in_stock", label: "Qty in stock", type: "number" },
      { key: "qty_ordered", label: "Qty ordered", type: "number" },
      { key: "reorder_level", label: "Reorder level", type: "number" },
      { key: "is_active", label: "Product active", type: "checkbox" },
      { key: "description", label: "Description", type: "textarea" },
    ],
    columns: [
      { key: "name", label: "Product" },
      { key: "product_code", label: "SKU" },
      { key: "category", label: "Category" },
      { key: "unit_price", label: "Unit price" },
      { key: "qty_in_stock", label: "In stock" },
      { key: "is_active", label: "Status" },
    ],
  },
  {
    key: "forecasts",
    title: "Forecasts",
    singular: "Forecast",
    description: "Set sales targets and monitor expected revenue achievement by period.",
    table: "sales_forecasts",
    fields: [
      { key: "name", label: "Forecast name", type: "text", required: true },
      { key: "period", label: "Period (e.g. 2026-Q4)", type: "text", required: true },
      { key: "target_amount", label: "Target amount (₹)", type: "number" },
      { key: "expected_amount", label: "Expected amount (₹)", type: "number" },
      { key: "owner", label: "Forecast owner", type: "text" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
    columns: [
      { key: "name", label: "Forecast" },
      { key: "period", label: "Period" },
      { key: "target_amount", label: "Target" },
      { key: "expected_amount", label: "Expected" },
      { key: "owner", label: "Owner" },
    ],
  },
  {
    key: "documents",
    title: "Documents",
    singular: "Document",
    description: "Organize proposals, contracts, NDAs, and shared sales collateral.",
    table: "sales_documents",
    fields: [
      { key: "name", label: "Document name", type: "text", required: true },
      { key: "document_type", label: "Document type", type: "select", options: ["Proposal", "Contract / MSA", "Quote", "NDA", "Brochure", "Invoice Copy", "Other"] },
      { key: "file_url", label: "Document URL", type: "url" },
      { key: "related_type", label: "Related to", type: "select", options: ["Lead", "Contact", "Account", "Deal", "Product", "Purchase Item", "Invoice"] },
      { key: "description", label: "Description", type: "textarea" },
    ],
    columns: [
      { key: "name", label: "Document" },
      { key: "document_type", label: "Type" },
      { key: "related_type", label: "Related to" },
      { key: "file_url", label: "Link" },
      { key: "created_at", label: "Added" },
    ],
  },
  {
    key: "purchase-orders",
    title: "Purchase Items",
    singular: "Purchase Item",
    description: "Track purchase items with vendor details, product line items, taxes, delivery dates, and terms.",
    table: "sales_purchase_orders",
    fields: [
      { key: "owner", label: "Owner", type: "text" },
      { key: "po_number", label: "Purchase item #", type: "text", required: true },
      { key: "subject", label: "Subject", type: "text", required: true },
      { key: "account_id", label: "Vendor name", type: "account" },
      { key: "contact_id", label: "Contact name", type: "contact" },
      { key: "requisition_no", label: "Requisition no.", type: "text" },
      { key: "tracking_number", label: "Tracking number", type: "text" },
      { key: "carrier", label: "Carrier", type: "select", options: ["Blue Dart", "Delhivery", "DTDC", "FedEx", "DHL", "India Post", "Self Pickup", "Other"] },
      { key: "order_date", label: "Purchase date", type: "date", required: true },
      { key: "expected_delivery_date", label: "Due / delivery date", type: "date" },
      { key: "payment_terms", label: "Payment terms", type: "select", options: PAYMENT_TERMS },
      { key: "status", label: "Status", type: "select", required: true, options: ["Draft", "Sent", "Approved", "Partially Received", "Received", "Cancelled"] },
      { key: "items", label: "Product line items", type: "line_items" },
      { key: "subtotal", label: "Subtotal (₹)", type: "number", readOnly: true },
      { key: "tax_amount", label: "Tax / GST (₹)", type: "number", readOnly: true },
      { key: "discount_amount", label: "Discount (₹)", type: "number" },
      { key: "amount", label: "Grand total (₹)", type: "number", required: true },
      { key: "billing_address", label: "Billing address", type: "textarea" },
      { key: "shipping_address", label: "Shipping address", type: "textarea" },
      { key: "terms_conditions", label: "Terms & conditions", type: "textarea" },
      { key: "notes", label: "Description / notes", type: "textarea" },
    ],
    columns: [
      { key: "po_number", label: "Item #" },
      { key: "subject", label: "Subject" },
      { key: "account_id", label: "Vendor" },
      { key: "order_date", label: "Purchase date" },
      { key: "amount", label: "Amount" },
      { key: "status", label: "Status" },
    ],
  },
  {
    key: "invoices",
    title: "Invoices",
    singular: "Invoice",
    description: "Issue itemized customer invoices linked to accounts, deals, purchase items, and products.",
    table: "sales_invoices",
    fields: [
      { key: "owner", label: "Invoice owner", type: "text" },
      { key: "invoice_number", label: "Invoice number", type: "text", required: true },
      { key: "subject", label: "Subject", type: "text", required: true },
      { key: "account_id", label: "Account name", type: "account" },
      { key: "contact_id", label: "Contact name", type: "contact" },
      { key: "deal_id", label: "Deal name", type: "deal" },
      { key: "purchase_order_id", label: "Reference purchase item", type: "purchase_order" },
      { key: "invoice_date", label: "Invoice date", type: "date", required: true },
      { key: "due_date", label: "Due date", type: "date" },
      { key: "payment_terms", label: "Payment terms", type: "select", options: PAYMENT_TERMS },
      { key: "status", label: "Status", type: "select", required: true, options: ["Draft", "Sent", "Partially Paid", "Paid", "Overdue", "Cancelled"] },
      { key: "items", label: "Product line items", type: "line_items" },
      { key: "subtotal", label: "Subtotal (₹)", type: "number", readOnly: true },
      { key: "tax_amount", label: "Tax / GST (₹)", type: "number", readOnly: true },
      { key: "discount_amount", label: "Discount (₹)", type: "number" },
      { key: "amount", label: "Grand total (₹)", type: "number", required: true },
      { key: "billing_address", label: "Billing address", type: "textarea" },
      { key: "shipping_address", label: "Shipping address", type: "textarea" },
      { key: "terms_conditions", label: "Terms & conditions", type: "textarea" },
      { key: "notes", label: "Description / notes", type: "textarea" },
    ],
    columns: [
      { key: "invoice_number", label: "Invoice #" },
      { key: "subject", label: "Subject" },
      { key: "account_id", label: "Account" },
      { key: "due_date", label: "Due date" },
      { key: "amount", label: "Amount" },
      { key: "status", label: "Status" },
    ],
  },
];

export function getSalesModule(key: string) {
  return SALES_MODULES.find((module) => module.key === key);
}
