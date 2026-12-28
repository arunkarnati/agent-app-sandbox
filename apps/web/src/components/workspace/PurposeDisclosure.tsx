type PurposeDisclosureProps = {
  description: string;
  longDescription?: string;
};

export function PurposeDisclosure({
  description,
  longDescription,
}: PurposeDisclosureProps) {
  return (
    <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
      {description}
      {longDescription ? ` ${longDescription}` : null}
    </p>
  );
}
