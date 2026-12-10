# Merchandising — to-do (garments buying house)

What the merchandising module still lacks for a garments buying house, written 2026-12-04 after
reading both repos (`O2S-backend/O2S/Features/Merchandising`, this repo's `features/merchandising` and
`lib/module-navigation.ts`). Use it as the baseline when comparing progress: move an item to **Done**
(with the date) when it ships, never renumber — the ids are stable.

Status: `todo` · `in progress` · `done (yyyy-mm-dd)` · `dropped`.

## Built at the time of writing (baseline)

Masters: Buyer, Style, Color, Size, Embellishment, GMT Cost Scope, GMT Parts.
Orders: Job / Purchase Order (PO details upload, AI Assist, Excel export, PO summary), Order Placement
(with a factory). Costing: GMT Costing, GMT Budget, GMT Booking. TNA + TNA report (PDF / Excel).
Merchandising Audit Log.

Deliberately skipped (not to do): costing / budget approval workflows; booking yarn-allocation and
accessories locks (ClickERP port leftovers).

## Gaps in what exists

| Id | Item | Notes | Status |
|----|------|-------|--------|
| M-01 | Fabric Source, Special Treatment, Technical Sheet setup pages | Pages on the existing APIs: `/merchandising/masters/fabric-sources`, `/special-treatments`, `/technical-sheets` (sidebar: Fabric Source Setup, Special Treatment Setup, Technical Sheet Entry). | done (2026-12-04) |
| M-02 | "Work Orders" and "Order Status" menus | In the sidebar (`/merchandising/production/orders/work-orders`, `/status`) but fell through to the `[...slug]` placeholder page. See M-10 and M-11. Order Status done 2026-12-05 (M-11); Work Orders done 2026-12-05 (M-10). | done |

## Pre-order / development

| Id | Item | Notes | Status |
|----|------|-------|--------|
| M-03 | Buyer enquiry / RFQ | Buyer's request, target price, quantity, status. | todo |
| M-04 | Price quotation & negotiation | Quote from costing, revisions, buyer counter-offers, agreed FOB. | todo |
| M-05 | Sample management | Proto / fit / size-set / PP / salesman / shipment samples: request, dispatch (courier, AWB), buyer comments, approval status. Sample types are a master since 2026-12-08 (`/merchandising/sample-type`, page `/merchandising/masters/sample-types`, menu "Sample Type"; the request saves `sampleTypeId`). Backend done 2026-12-08 (`/merchandising/sample-request`, menu "Sample Management", organization-wide: buyer + style required, job / PO optional (pickers `job-options` / `job-po-options`), optional supplier, colour / size lines, number `SMP-<serial>`, rounds sent with courier / AWB and the buyer's decision on the latest round (Approved / Approved with comments / Rejected, file attachment), status OPEN -> SUBMITTED -> decision, cancel / reopen, overdue flag); page done 2026-12-08 (`/merchandising/production/orders/samples`, sidebar Samples & Approvals → Sample Management: filtered list with overdue flag and last round, editor with keyboard line grid and Rounds section, send / correct dispatch / feedback / take back, number-format Configuration, deleted list). | done (2026-12-08) |
| M-06 | Tech pack & measurement spec | POM / grading per size attached to the style (Style has only an image and SMVs today). | todo |
| M-07 | Approvals tracker | Lab dips, strike-offs, trims / accessories, fabric quality — submission rounds and status. Backend done 2026-12-08 (`/merchandising/approval`, menu "Approvals", organization-wide: fixed types Lab Dip / Strike-off / Embroidery / Trims / Fabric Quality / Print-Wash Test, buyer + style required, GMT colour / job / PO / supplier / material optional, number `APR-<serial>`, rounds as Sample Management with the options sent (A, B, C) and the approved option on approval, cancel / reopen, overdue flag); page done 2026-12-08 (`/merchandising/production/orders/approvals`, sidebar Samples & Approvals → Approvals: type filter, type picker on New, rounds with options sent / approved option, number-format Configuration, deleted list). | done (2026-12-08) |

## Vendor / factory side

| Id | Item | Notes | Status |
|----|------|-------|--------|
| M-08 | Vendor (factory) profile & compliance | Capacity, product categories, audits (BSCI, WRAP, Sedex, Accord), certificate expiry, vendor rating. | todo |
| M-09 | Factory quotation comparison | Several factories quote the same style, one is chosen (Order Placement picks a factory directly today). | todo |
| M-10 | Factory PO / work order document | Printable / PDF order to the factory with terms. Fills the "Work Orders" placeholder (M-02). Backend done 2026-12-05 (`/merchandising/work-order`: made from an order placement, a placement line's quantity split over work orders but never exceeded, number from the "Work Order" format `WO-<serial>`, DRAFT -> ISSUED -> ACKNOWLEDGED / CANCELLED, a change after issue is a revision with a reason, PDF letterhead document, Excel, list export); page done 2026-12-05 (`/merchandising/production/orders/work-orders`: filtered list with Export, editor with keyboard line grid, terms, revisions, issue / acknowledge / cancel, PDF / Excel downloads, deleted drafts). Reworked the same day into supplier work orders of four types — Accessories, Fabric, Yarn, Embellishment — each with its own New dialog, line columns, number series (AWO- / FWO- / YWO- / EWO-) and number-format Configuration; lines typed in for a job (no longer from an order placement); no list export. Terms became the organization's own lists (Delivery Term, Ship Mode, Port of Loading, Payment Term pages) and each material type's Configuration got its Item groups filter. 2026-12-06: buyer, job, PO and style moved to the lines, so one work order covers several jobs and buyers of a factory. Fabric Work Order renamed Fabric Purchase Work Order (keys `fabric-purchase-work-order-*`). | done |

## Execution / follow-up

| Id | Item | Notes | Status |
|----|------|-------|--------|
| M-11 | Order status / production follow-up | Daily cutting / sewing / finishing / packing quantities per PO against plan, delay flags, tied to TNA. Fills the "Order Status" placeholder (M-02). Backend done 2026-12-04 (`/merchandising/order-status`: progress per colour per day, TNA actual dates, status ON_TRACK / AT_RISK / DELAYED / SHIPPED); page done 2026-12-05 (`/merchandising/production/orders/status`: summary tiles, filtered list with Excel export / print, detail dialog with TNA actual dates, progress log and colour / size breakdown, daily progress dialog per colour). | done |
| M-12 | Quality inspections | Inline / mid / final (AQL), defect list, inspector, result, pass / fail per shipment. Backend done 2026-12-10 (`/merchandising/quality-inspection`, factory-based, number `QI-<serial>`; acceptance numbers typed in, no AQL table; Complete gives PASS / FAIL from the counts, FAIL may also be given by hand; report PDF). Page done 2026-12-10 (sidebar Merchandising → Production → Quality → Inspections: type, buyer / style / job (top bar factory) / PO / colour, shipment for a final one, inspector, lot / sample / AQL / accept numbers, defects grid with common defect names, report file, Complete / Reopen, PDF). Shipments show the final inspection verdict (QC passed / failed / pending) and its numbers; shipping is not blocked by it. | done (2026-12-10) |
| M-13 | Order amendments | Tracked quantity / price / delivery changes with buyer confirmation history. | todo |

## Shipment & commercial

| Id | Item | Notes | Status |
|----|------|-------|--------|
| M-14 | Shipment plan & booking | Ex-factory date, mode (sea / air), forwarder, vessel, ETD / ETA, partial shipments per PO. Backend done 2026-12-08 (`/merchandising/shipment`, menu "Shipment", factory-based: buyer, route (ship mode, delivery term = Incoterm, port of loading / discharge, final destination, forwarder), booking (booking no, vessel / flight, voyage, container, B/L / AWB, ETD, ETA), cargo (cartons, gross / net weight, CBM), lines = job lines PO + style + colour + size with quantity (a PO split over several shipments, order / other shipments / balance shown, not capped), number `SHP-<serial>`, status PLANNED -> BOOKED -> SHIPPED -> ARRIVED, cancel / reopen / one step back, overdue flag; new masters Forwarder and Port of Discharge; Order Status's Shipped now comes from shipped / arrived shipments, the hand-typed Shipped is gone); page done 2026-12-08 (`/merchandising/production/orders/shipments`, sidebar Shipping → Shipments: filtered list, editor with Route & Booking / Cargo / PO Lines (Add PO lines picker: job → PO → tick lines, qty = balance), status steps in the editor and the row menu, number-format Configuration, deleted list; Forwarder Setup and Port of Discharge Setup under Masters; Order Status detail has a Shipments tab). | done (2026-12-08) |
| M-15 | Packing list & commercial invoice | Carton / ratio packing list, invoice, shipping documents. Backend done 2026-12-09 (`/merchandising/packing-list` and `/merchandising/commercial-invoice`, menus "Packing List" / "Commercial Invoice", both factory-based, one live of each per shipment that is not cancelled. Packing list: carton runs "Ctn 1–40" = job + PO + style + colour of the shipment's lines with pieces per carton per size (one size Solid, several Assorted), carton L × W × H cm, net / gross kg per carton; packing more of a line than the shipment holds is refused, less is allowed; its totals (cartons, weights, CBM) are the shipment's cargo, read only on the Shipment while it exists; number `PKL-<serial>`. Commercial invoice: lines = the shipment's lines by job + PO + style + colour (pieces always the shipment's), unit price from the job lines' FOB weighted by size (editable), description, Less / Add adjustments, net amount and amount in words; currency, payment term, L/C, EXP, HS code, consignee, notify party, goods, marks; DRAFT → Issue (every line priced) → ISSUED → Reopen; a draft follows the shipment's lines, an issued one blocks line changes and cancelling the shipment; number `INV-<serial>`. Both print as PDF and Excel); pages done 2026-12-09 (`/merchandising/production/orders/packing-lists` and `/commercial-invoices`, sidebar Shipping → Packing Lists / Commercial Invoices: lists, editors (carton-run grid with live packed / balance per shipment line; invoice lines and adjustments with live totals, Issue / Reopen), Export PDF / Excel, number-format Configuration, deleted lists; the Shipment editor shows its packing list and invoice with links, cargo read only from the packing list). | done (2026-12-09) |
| M-16 | Export LC / sales contract, back-to-back LC / PI | Buyer's LC, factory proforma invoices, amendments. Backend done 2026-12-09 (`/merchandising/export-lc`, `/proforma-invoice`, `/back-to-back-lc`, menus "Export LC" / "Proforma Invoice" / "Back to Back LC", organization-wide. Export LC: L/C or sales contract, buyer, currency, value + tolerance, expiry / last shipment, banks, terms, BTB limit %, lines = job + PO + style of the buyer's job lines (one live L/C per line, total within value + tolerance), DRAFT → OPEN → CLOSED, cancel / reopen, saving an open L/C is an amendment (reason, log of changes); shows BTB used / balance and invoiced / balance. Proforma Invoice: a supplier's PI against our issued / acknowledged work orders (lines = work order lines, quantity ≤ balance), locked while on a live BTB. Back to Back LC: to a supplier against an export L/C for some of the supplier's PIs, value = the PIs' total, within the export L/C's BTB limit, DRAFT → OPENED (needs L/C no. + date, export L/C open) → CLOSED, cancel / reopen, amendments. The Commercial Invoice picks the export L/C (its L/C no. / date copied). Numbers `ELC-` / `PI-` / `BTB-<serial>`); pages done 2026-12-09 (`/merchandising/production/orders/export-lcs`, `/proforma-invoices`, `/back-to-back-lcs`, sidebar Commercial & L/C → Export LCs / Proforma Invoices / Back to Back LCs: filtered lists, editors with line pickers (job → PO lines; work order → lines; PIs of the supplier), limit and usage cards, status steps, amendment log, number-format Configuration, deleted lists; the Commercial Invoice editor has an Export L/C picker). 2026-12-10: saving an open export / back-to-back L/C is an Amendment (numbered, with the bank's notice attached) or a Correction of an entry mistake (not numbered, logged as such); every history row's reason (and an amendment's date and notice) can be edited afterwards. | done (2026-12-10) |
| M-17 | Payments & commission | Buyer receipts, factory payments, buying-house commission per PO — receivable vs. received. Backend done 2026-12-10 (`/merchandising/buyer-receipt`, `/supplier-payment`, `/commission`; numbers `RCV-` / `PAY-` / `CMR-<serial>`; commission rates on Buyer and Job). Pages done 2026-12-10 (sidebar Merchandising → Production → Payments: Buyer Receipts (a buyer's remittance split across its issued commercial invoices, received + deductions ≤ outstanding), Supplier Payments (bank transfer / BTB L/C maturity / cheque / cash, split across the supplier's PIs, ≤ payable), Commission Statement (a report per job + PO + style: rate, invoiced, earned, received, balance; totals per currency; Excel / Print) and Commission Receipts (from the buyer or the factory, against statement rows). The Buyer and Job forms carry the commission rate; Commercial Invoices show received / outstanding (filter Outstanding only, no Reopen once settled), Proforma Invoices paid / payable (locked once paid), Export LCs realised, Back to Back LCs paid). | done (2026-12-10) |
| M-18 | Claims & discounts | Buyer claims, chargebacks (late / short shipment), air-freight penalties recovered from the factory. | todo |

## Masters & reporting

| Id | Item | Notes | Status |
|----|------|-------|--------|
| M-19 | Season, Brand / Department masters | Seasons menu is commented out in `lib/module-navigation.ts`. | todo |
| M-20 | Merchandiser teams | Job's merchandiser is an Employee; no team setup (team leader, members, buyers assigned to a team). | todo |
| M-21 | Ports, Incoterms, Payment terms masters | Needed by M-14 – M-16. Delivery Term (Incoterm), Payment Term, Ship Mode, Port of Loading (2026-12-05) and Port of Discharge, Forwarder (2026-12-08) are master pages; M-15 / M-16 (commercial docs, L/Cs) needed nothing beyond them (2026-12-09); the banks on an L/C are free text, a Bank master would be the next step. | mostly done (2026-12-09) |
| M-22 | Dashboards & reports | Order book by buyer / season / factory, shipment pending, TNA delay heat-map, sample status, factory capacity booked, commission report. | todo |

## Suggested order

M-01 → M-10 / M-11 (fill the placeholders) → M-05 / M-07 (samples, approvals) → M-14 – M-17 (shipment
and commercial; commission is where a buying house earns).
