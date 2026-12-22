import { useAisleKinds, useAisleStorageLocations } from '@/services/api/use-aisle-kinds'
import { useStorageLocationKinds } from '@/services/api/use-storage-location-kinds'
import { useUnits } from '@/services/api/use-units'

/** The aisles, the storage locations with the usual one of each aisle, and the units, once loaded. */
export const useShoppingReferences = () => {
  const aisles = useAisleKinds()
  const aisleLocations = useAisleStorageLocations()
  const locations = useStorageLocationKinds()
  const units = useUnits()

  return { aisleLocations: aisleLocations.data, aisles: aisles.data, locations: locations.data, units: units.data }
}
