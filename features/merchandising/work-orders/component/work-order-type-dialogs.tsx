"use client"

import type { WorkOrderType } from "../work-order.const"
import {
  LookupCell,
  LookupHeader,
  TextCell,
  WorkOrderFormDialog,
  type WorkOrderFormDialogProps,
  type WorkOrderLineColumn,
  type WorkOrderTypeConfig,
} from "./work-order-form-dialog"

// Each work order type has its own dialog: its title, description and line columns. The order fields, the common line
// columns (Unit, Qty, Rate, Delivery Date, Remarks, Amount), terms, status and footer come from WorkOrderFormDialog.

const MATERIALS_PAGE = "/app-config/data/materials"
const COLORS_PAGE = "/merchandising/masters/colors"

function materialColumn(label: string, noun: string): WorkOrderLineColumn {
  return {
    id: "material",
    header: <LookupHeader label={label} href={MATERIALS_PAGE} noun={noun} />,
    width: 190,
    edit: ({ line, gridCell, setMaterial, lookups }) => (
      <LookupCell value={line.material} onChange={setMaterial} loadItems={lookups.material} gridCell={gridCell} placeholder={label} />
    ),
    text: (line) => line.material?.label ?? "",
  }
}

function colorColumn(id: "color" | "gmtColor", label: string): WorkOrderLineColumn {
  return {
    id,
    header: <LookupHeader label={label} href={COLORS_PAGE} noun="color" />,
    width: 130,
    edit: ({ line, gridCell, update, lookups }) => (
      <LookupCell value={line[id]} onChange={(option) => update({ [id]: option })} loadItems={lookups.color} gridCell={gridCell} placeholder={label} />
    ),
    text: (line) => line[id]?.label ?? "",
  }
}

type TextKey = "sizeSpec" | "gsm" | "dia" | "fabricForm" | "countComposition" | "lot"

function textColumn(id: TextKey, label: string, width: number, maxLength: number, placeholder?: string): WorkOrderLineColumn {
  return {
    id,
    header: label,
    width,
    edit: ({ line, gridCell, update }) => (
      <TextCell value={line[id]} maxLength={maxLength} placeholder={placeholder} gridCell={gridCell} onChange={(value) => update({ [id]: value })} />
    ),
    text: (line) => line[id],
  }
}

const ACCESSORIES: WorkOrderTypeConfig = {
  type: "ACCESSORIES",
  createDescription: "জবের জন্য সাপ্লায়ারকে এক্সেসরিজের অর্ডার দিন: আইটেম, আইটেমের রঙ, সাইজ / স্পেক, GMT Color, পরিমাণ ও রেট লিখুন।",
  columns: [
    materialColumn("Item", "material"),
    colorColumn("color", "Item Color"),
    textColumn("sizeSpec", "Size / Spec", 110, 100, "18L, 2 cm"),
    colorColumn("gmtColor", "GMT Color"),
  ],
  linesHelp: "আইটেম বেছে নিলে তার ইউনিট নিজে থেকে বসে যায়। Enter নিচের সারিতে, Tab পরের ঘরে যায়; কিছু না লেখা সারি সেভ হয় না।",
}

const FABRIC: WorkOrderTypeConfig = {
  type: "FABRIC",
  createDescription: "জবের জন্য সাপ্লায়ারকে ফেব্রিকের অর্ডার দিন: ফেব্রিক, রঙ, GSM, Dia, Fabric Form, পরিমাণ ও রেট লিখুন।",
  columns: [
    materialColumn("Fabric", "material"),
    colorColumn("color", "Fabric Color"),
    textColumn("gsm", "GSM", 80, 50, "160"),
    textColumn("dia", "Dia", 80, 50, "72\""),
    textColumn("fabricForm", "Fabric Form", 110, 50, "Open / Tube"),
  ],
  linesHelp: "ফেব্রিক বেছে নিলে তার ইউনিট নিজে থেকে বসে যায়। Enter নিচের সারিতে, Tab পরের ঘরে যায়; কিছু না লেখা সারি সেভ হয় না।",
}

const YARN: WorkOrderTypeConfig = {
  type: "YARN",
  createDescription: "জবের জন্য সাপ্লায়ারকে ইয়ার্নের অর্ডার দিন: ইয়ার্ন, Count / Composition, রঙ, Lot, পরিমাণ ও রেট লিখুন।",
  columns: [
    materialColumn("Yarn", "material"),
    textColumn("countComposition", "Count / Composition", 180, 200, "30/1 100% Cotton"),
    colorColumn("color", "Yarn Color"),
    textColumn("lot", "Lot", 90, 50),
  ],
  linesHelp: "ইয়ার্ন বেছে নিলে তার ইউনিট নিজে থেকে বসে যায়। Enter নিচের সারিতে, Tab পরের ঘরে যায়; কিছু না লেখা সারি সেভ হয় না।",
}

const EMBELLISHMENT: WorkOrderTypeConfig = {
  type: "EMBELLISHMENT",
  createDescription: "জবের জন্য সাপ্লায়ারকে এমবেলিশমেন্টের কাজ দিন: এমবেলিশমেন্ট, স্টাইল, GMT Part, GMT Color, পিস হিসেবে পরিমাণ ও রেট লিখুন।",
  columns: [
    {
      id: "embellishment",
      header: <LookupHeader label="Embellishment" href="/merchandising/masters/embellishments" noun="embellishment" />,
      width: 170,
      edit: ({ line, gridCell, update, lookups }) => (
        <LookupCell value={line.embellishment} onChange={(embellishment) => update({ embellishment })} loadItems={lookups.embellishment} gridCell={gridCell} placeholder="Embellishment" />
      ),
      text: (line) => line.embellishment?.label ?? "",
    },
    {
      id: "style",
      header: <LookupHeader label="Style" href="/merchandising/masters/styles" noun="style" />,
      width: 150,
      edit: ({ line, gridCell, update, lookups }) => (
        <LookupCell value={line.style} onChange={(style) => update({ style })} loadItems={lookups.style} gridCell={gridCell} placeholder="Style" />
      ),
      text: (line) => line.style?.label ?? "",
    },
    {
      id: "gmtPart",
      header: <LookupHeader label="GMT Part" href="/merchandising/masters/gmt-parts" noun="GMT part" />,
      width: 130,
      edit: ({ line, gridCell, update, lookups }) => (
        <LookupCell value={line.gmtPart} onChange={(gmtPart) => update({ gmtPart })} loadItems={lookups.part} gridCell={gridCell} placeholder="GMT part" />
      ),
      text: (line) => line.gmtPart?.label ?? "",
    },
    colorColumn("gmtColor", "GMT Color"),
  ],
  linesHelp: "Style-এ শুধু জবের বায়ারের স্টাইল আসে; Job বদলালে বেছে নেওয়া স্টাইল মুছে যায়। Enter নিচের সারিতে, Tab পরের ঘরে যায়; কিছু না লেখা সারি সেভ হয় না।",
}

export function AccessoriesWorkOrderDialog(props: WorkOrderFormDialogProps) {
  return <WorkOrderFormDialog {...props} config={ACCESSORIES} />
}

export function FabricWorkOrderDialog(props: WorkOrderFormDialogProps) {
  return <WorkOrderFormDialog {...props} config={FABRIC} />
}

export function YarnWorkOrderDialog(props: WorkOrderFormDialogProps) {
  return <WorkOrderFormDialog {...props} config={YARN} />
}

export function EmbellishmentWorkOrderDialog(props: WorkOrderFormDialogProps) {
  return <WorkOrderFormDialog {...props} config={EMBELLISHMENT} />
}

/** The dialog of a work order's type: the New button's pick in create mode, the record's type in edit mode. */
export function WorkOrderTypeDialog({ type, ...props }: WorkOrderFormDialogProps & { type: WorkOrderType }) {
  switch (type) {
    case "FABRIC":
      return <FabricWorkOrderDialog {...props} />
    case "YARN":
      return <YarnWorkOrderDialog {...props} />
    case "EMBELLISHMENT":
      return <EmbellishmentWorkOrderDialog {...props} />
    default:
      return <AccessoriesWorkOrderDialog {...props} />
  }
}
