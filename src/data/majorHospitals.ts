export type MajorHospital = {
  name: string
  county: string
  address: string
  phone: string
  emergencyPhone?: string
}

export const majorHospitals: MajorHospital[] = [
  { name: 'The Nairobi Hospital', county: 'Nairobi', address: 'Argwings Kodhek Road, Nairobi', phone: '+254202284000', emergencyPhone: '+254709461000' },
  { name: 'Kenyatta National Hospital', county: 'Nairobi', address: 'Hospital Road, Upper Hill, Nairobi', phone: '+254207726741' },
  { name: 'Moi Teaching and Referral Hospital', county: 'Uasin Gishu', address: 'Nandi Road, Eldoret', phone: '+2540532033471', emergencyPhone: '+2540532063302' },
  { name: 'Aga Khan University Hospital, Nairobi', county: 'Nairobi', address: 'Third Parklands Avenue, Nairobi', phone: '+254203366100', emergencyPhone: '+254711092000' },
  { name: 'Aga Khan Hospital, Mombasa', county: 'Mombasa', address: 'Vanga Road, Mombasa', phone: '+254412221618' },
  { name: 'Coast General Teaching and Referral Hospital', county: 'Mombasa', address: 'Kisauni Road, Mombasa', phone: '+254412231842' },
  { name: 'Jaramogi Oginga Odinga Teaching and Referral Hospital', county: 'Kisumu', address: 'Ring Road, Kisumu', phone: '+254572202362' },
  { name: 'Tenwek Hospital', county: 'Bomet', address: 'Bomet-Bomet Road, Bomet', phone: '+254725001000' },
  { name: 'Kijabe Hospital', county: 'Kiambu', address: 'Kijabe, Kiambu County', phone: '+254202324000' },
  { name: 'PCEA Kikuyu Hospital', county: 'Kiambu', address: 'Kikuyu, Kiambu County', phone: '+254202581000' },
  { name: 'Machakos Level 5 Hospital', county: 'Machakos', address: 'Machakos, Machakos County', phone: '+254444023000' },
  { name: 'Nyeri County Referral Hospital', county: 'Nyeri', address: 'Nyeri Town, Nyeri County', phone: '+254612030700' },
  { name: 'Kisii Teaching and Referral Hospital', county: 'Kisii', address: 'Hospital Road, Kisii', phone: '+254208523000' },
  { name: 'Garissa County Referral Hospital', county: 'Garissa', address: 'Garissa Town, Garissa County', phone: '+254462100100' },
  { name: 'Mombasa Hospital', county: 'Mombasa', address: 'Vanga Road, Mombasa', phone: '+254412231111' },
  { name: 'Gertrude\'s Children\'s Hospital', county: 'Nairobi', address: 'Muthaiga, Nairobi', phone: '+254720555555' },
]
