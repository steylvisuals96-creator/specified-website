/** Logo van Specified: het volledige woordmerk (inkt op papier, licht op grafiet), of alleen het teken. */
export function Woordmerk({ hoogte = 22 }: { hoogte?: number }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/merk/logo-specified-inkt.svg" alt="Specified" className="alleen-licht" style={{ height: hoogte, width: "auto" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/merk/logo-specified.svg" alt="Specified" className="alleen-donker" style={{ height: hoogte, width: "auto" }} />
    </>
  );
}

export function Teken({ grootte = 22 }: { grootte?: number }) {
  return (
    <svg width={grootte} height={grootte} viewBox="-0.5 -1.45 27.3 27.3" aria-hidden="true">
      <path
        fill="#dffd7b"
        d="M.5,0c0,1.7.3,3.4,1,4.9.6,1.6,1.6,3,2.8,4.2,1.2,1.2,2.6,2.2,4.2,2.8s3.2,1,4.9,1,3.4-.3,4.9-1c1.6-.6,3-1.6,4.2-2.8s2.1-2.6,2.8-4.2C25.9,3.3,26.3,1.7,26.3,0Z"
      />
      <path
        fill="#dffd7b"
        d="M1.2,16.4c1,2.4,2.6,4.4,4.8,5.8,2.1,1.4,4.7,2.2,7.2,2.2s5.1-.8,7.3-2.2c2.2-1.4,3.8-3.5,4.8-5.9l-4-1.6c-.7,1.6-1.8,2.9-3.2,3.9-1.4,1-3.1,1.5-4.8,1.5s-3.4-.5-4.8-1.4c-1.4-.9-2.5-2.3-3.2-3.9l-4,1.7Z"
      />
    </svg>
  );
}
