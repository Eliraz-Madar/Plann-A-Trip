import LandscapeIcon from '@mui/icons-material/Landscape';
import VisibilityIcon from '@mui/icons-material/Visibility';
import WaterDropIcon from '@mui/icons-material/WaterDrop';
import CabinIcon from '@mui/icons-material/Cabin';
import ForestIcon from '@mui/icons-material/Forest';
import MuseumIcon from '@mui/icons-material/Museum';
import CastleIcon from '@mui/icons-material/Castle';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import HotelIcon from '@mui/icons-material/Hotel';
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation';
import DeckIcon from '@mui/icons-material/Deck';
import ParkIcon from '@mui/icons-material/Park';
import PlaceIcon from '@mui/icons-material/Place';

// Display metadata for the server's POI categories
// (server/src/features/places/places.categories.js).
export const POI_CATEGORIES = {
  peak: { label: 'Mountain Peak', Icon: LandscapeIcon },
  viewpoint: { label: 'Viewpoint', Icon: VisibilityIcon },
  water: { label: 'Water Source', Icon: WaterDropIcon },
  shelter: { label: 'Shelter', Icon: CabinIcon },
  nature: { label: 'Nature Reserve', Icon: ForestIcon },
  attraction: { label: 'Attraction', Icon: MuseumIcon },
  historic: { label: 'Historic Site', Icon: CastleIcon },
  bike: { label: 'Bike Service', Icon: DirectionsBikeIcon },
  food: { label: 'Food & Drink', Icon: RestaurantIcon },
  lodging: { label: 'Accommodation', Icon: HotelIcon },
  fuel: { label: 'Fuel Station', Icon: LocalGasStationIcon },
  picnic: { label: 'Picnic Site', Icon: DeckIcon },
  park: { label: 'Park', Icon: ParkIcon },
};

const FALLBACK = { label: 'Place', Icon: PlaceIcon };

// Saved trips from before categories existed only have a `type` label.
export const getCategoryMeta = (category, type) => POI_CATEGORIES[category]
  || { ...FALLBACK, label: type || FALLBACK.label };
