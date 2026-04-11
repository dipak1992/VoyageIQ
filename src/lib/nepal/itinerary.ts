import type { ItineraryDay, ItineraryItem } from "@/types/trip";
import type { Trek } from "./treks";
import type { TripInputData } from "@/types/trip";

// ── Pre-built day templates per trek ─────────────────────────

const EBC_ITINERARY: Array<{ theme: string; summary: string; items: Omit<ItineraryItem, "id">[] }> = [
  {
    theme: "Arrival in Kathmandu",
    summary: "Land at TIA, transfer to Thamel, permit collection and gear check.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "transport", title: "Arrive Kathmandu (TIA)", description: "Clear immigration, collect baggage, transfer to Thamel hotel.", location: "Tribhuvan International Airport", estimatedCost: 20, duration: 120, tip: "Agree meter rate before taxi or use pre-paid counter." },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Collect permits & gear", description: "Nepal Tourism Board for TIMS + Sagarmatha NP permit. Rent missing gear on Thamel main street.", location: "Thamel, Kathmandu", estimatedCost: 60, duration: 180, tip: "Renting gear is cheaper than buying. Trekking poles essential." },
      { orderIndex: 2, timeSlot: "Evening", type: "meal", title: "Dal Bhat at OR2K", description: "Traditional Nepali thali — unlimited refills. Great carb-loading before the trek.", location: "Thamel", estimatedCost: 8, duration: 60 },
    ],
  },
  {
    theme: "Kathmandu Sightseeing",
    summary: "Swayambhunath Stupa, Pashupatinath Temple, Boudhanath — UNESCO World Heritage sites.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Swayambhunath (Monkey Temple)", description: "Climb 365 steps to the hilltop stupa with panoramic Kathmandu valley views.", location: "Swayambhunath", estimatedCost: 4, duration: 120, tip: "Go early to avoid crowds and see morning prayers." },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Boudhanath Stupa", description: "One of the world's largest Buddhist stupas — circumambulate with pilgrims, visit monastery.", location: "Boudhanath", estimatedCost: 3, duration: 120 },
      { orderIndex: 2, timeSlot: "Evening", type: "meal", title: "Rooftop dinner overlooking Boudhanath", description: "Many cafes around the stupa offer views while you eat momos and thukpa.", location: "Boudhanath", estimatedCost: 10, duration: 90 },
    ],
  },
  {
    theme: "Fly Kathmandu → Lukla, Trek to Phakding",
    summary: "The legendary 35-minute mountain flight to the world's most dangerous airport, then first trail steps.",
    items: [
      { orderIndex: 0, timeSlot: "Early Morning", type: "transport", title: "Flight to Lukla (2860m)", description: "Depart 6–7am for dramatic mountain flight. Lukla airstrip carved into a cliff.", location: "Lukla Airport", estimatedCost: 180, duration: 35, tip: "Weather cancellations common. Build 2 buffer days into your itinerary." },
      { orderIndex: 1, timeSlot: "Morning", type: "activity", title: "Trek Lukla → Phakding (2652m)", description: "Gentle 3-hour downhill trek through pine forests and Sherpa villages along Dudh Koshi river.", location: "Phakding", estimatedCost: 0, duration: 180, tip: "Take it easy — your body is adjusting to altitude." },
      { orderIndex: 2, timeSlot: "Evening", type: "rest", title: "Rest and acclimatize", description: "Stay hydrated, avoid alcohol, rest at teahouse. Observe how you feel.", location: "Phakding Teahouse", estimatedCost: 15, duration: 60 },
    ],
  },
  {
    theme: "Phakding → Namche Bazaar (3440m)",
    summary: "Climb to the Sherpa capital — the last major supply point before high altitude.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Trek to Namche Bazaar", description: "Cross Hillary Suspension Bridge, steep 600m climb to Namche. First views of Everest possible.", location: "Namche Bazaar", estimatedCost: 0, duration: 300, tip: "The climb to Namche is tough — pace yourself and take breaks." },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Explore Namche Bazaar", description: "Sherpa Museum, bakeries, gear shops, spectacular mountain views. Saturday market if timing aligns.", location: "Namche Bazaar", estimatedCost: 5, duration: 120 },
    ],
  },
  {
    theme: "Namche Acclimatization Day",
    summary: "Critical rest day — hike high, sleep low to prepare your body for altitude.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Hike to Everest View Hotel (3880m)", description: "Short 2-hour hike for first guaranteed Everest view. Return to sleep at Namche (3440m).", location: "Syangboche", estimatedCost: 10, duration: 240, tip: "This acclimatization day is medically important — do not skip it." },
      { orderIndex: 1, timeSlot: "Afternoon", type: "rest", title: "Rest, hydrate, observe symptoms", description: "Check for AMS symptoms: headache, nausea, dizziness. Descend if severe.", location: "Namche Bazaar", estimatedCost: 0, duration: 180 },
    ],
  },
  {
    theme: "Namche → Tengboche (3867m)",
    summary: "Dramatic trail with Ama Dablam views to the famous Tengboche Monastery.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Trek to Tengboche", description: "5-hour trail with stunning Himalayan panorama including Everest, Lhotse, and Ama Dablam.", location: "Tengboche", estimatedCost: 0, duration: 300, tip: "Bring warm layers — temperature drops significantly after noon." },
      { orderIndex: 1, timeSlot: "Evening", type: "activity", title: "Tengboche Monastery puja ceremony", description: "Attend evening prayers at the highest monastery in Nepal — atmospheric and spiritual.", location: "Tengboche Monastery", estimatedCost: 2, duration: 60 },
    ],
  },
  {
    theme: "Tengboche → Dingboche (4360m)",
    summary: "Enter the high alpine zone — vegetation thins, mountains dominate.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Trek to Dingboche", description: "5-hour trek through rhododendron forests to the high-altitude village. Ama Dablam dominates the view.", location: "Dingboche", estimatedCost: 0, duration: 300, tip: "Drink 4+ liters of water daily at this altitude." },
    ],
  },
  {
    theme: "Dingboche Acclimatization",
    summary: "Second acclimatization day — hike to Naghun Hill for 360° Himalayan views.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Hike Naghun Hill (5100m)", description: "4-5 hour acclimatization hike with views of Makalu, Lhotse, and Island Peak. Return to sleep at 4360m.", location: "Naghun Hill", estimatedCost: 0, duration: 300, tip: "If you feel headache or nausea during this hike, descend immediately." },
    ],
  },
  {
    theme: "Dingboche → Lobuche (4940m)",
    summary: "Crossing into the death zone approach — stark and dramatic high-altitude landscape.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Trek to Lobuche via Thukla Pass", description: "Pass the Thukla memorial cairns for lost climbers — a sobering, powerful moment before the final push.", location: "Lobuche", estimatedCost: 0, duration: 300, tip: "Some trekkers experience significant symptoms here. Monitor yourself closely." },
    ],
  },
  {
    theme: "Lobuche → Gorak Shep → EBC → Gorak Shep",
    summary: "The summit day — reaching Everest Base Camp 5364m.",
    items: [
      { orderIndex: 0, timeSlot: "Early Morning", type: "activity", title: "Trek to Gorak Shep (5164m)", description: "2.5-hour trek to the last settlement before EBC across the Khumbu glacier moraine.", location: "Gorak Shep", estimatedCost: 0, duration: 150 },
      { orderIndex: 1, timeSlot: "Morning", type: "activity", title: "🏔️ Everest Base Camp (5364m)", description: "Stand at the base of the world's highest mountain. The Khumbu Icefall towers above. EBC is a working camp during climbing season — colorful tents visible.", location: "Everest Base Camp", estimatedCost: 0, duration: 180, tip: "Take your time at EBC. You've earned it. Photos with the EBC sign for the memory." },
      { orderIndex: 2, timeSlot: "Afternoon", type: "rest", title: "Return to Gorak Shep, rest", description: "Total round trip is ~7 hours. Rest and prepare for Kala Patthar sunrise tomorrow.", location: "Gorak Shep Teahouse", estimatedCost: 18, duration: 60 },
    ],
  },
  {
    theme: "Kala Patthar Sunrise → Pheriche",
    summary: "Dawn summit of Kala Patthar (5545m) — the best Everest viewpoint on the trek.",
    items: [
      { orderIndex: 0, timeSlot: "Pre-dawn (4am)", type: "activity", title: "Summit Kala Patthar (5545m)", description: "Headlamp hike to the rocky peak above Gorak Shep for the most iconic Everest sunrise view in the world.", location: "Kala Patthar", estimatedCost: 0, duration: 180, tip: "Coldest point of the entire trek — -15°C possible. Full down jacket essential." },
      { orderIndex: 1, timeSlot: "Morning", type: "activity", title: "Descend to Pheriche (4371m)", description: "Begin the rapid descent. Your body feels the difference immediately as you lose altitude.", location: "Pheriche", estimatedCost: 0, duration: 300 },
    ],
  },
  {
    theme: "Pheriche → Namche Bazaar",
    summary: "Long descent day — your legs do the work now.",
    items: [
      { orderIndex: 0, timeSlot: "All day", type: "activity", title: "Descent to Namche (3440m)", description: "7-8 hour descent passing Tengboche. Your pace is faster going down but knees take the impact.", location: "Namche Bazaar", estimatedCost: 0, duration: 480, tip: "Trekking poles essential for descent. Knee pain common — pace yourself." },
    ],
  },
  {
    theme: "Namche → Lukla",
    summary: "Final trekking day — return to Lukla and celebrate.",
    items: [
      { orderIndex: 0, timeSlot: "All day", type: "activity", title: "Trek to Lukla (2860m)", description: "6-7 hour final descent through rhododendron forest. Celebrate at Lukla teahouse tonight.", location: "Lukla", estimatedCost: 0, duration: 420, tip: "Book your return Lukla flight from Kathmandu before you leave — seats fill fast." },
      { orderIndex: 1, timeSlot: "Evening", type: "meal", title: "Celebration dinner in Lukla", description: "Cold beer (finally allowed!) and a full meal. Share stories with fellow trekkers.", location: "Lukla", estimatedCost: 15, duration: 90 },
    ],
  },
  {
    theme: "Fly Lukla → Kathmandu",
    summary: "Return flight and final Kathmandu evening.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "transport", title: "Flight back to Kathmandu", description: "35-minute flight with a completely different perspective now that you've trekked below those peaks.", location: "Tribhuvan Airport", estimatedCost: 180, duration: 35 },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Gear return & souvenir shopping", description: "Return rented gear, pick up thangka paintings, pashmina, prayer flags as souvenirs.", location: "Thamel", estimatedCost: 30, duration: 120 },
    ],
  },
];

const POKHARA_CHITWAN_ITINERARY: Array<{ theme: string; summary: string; items: Omit<ItineraryItem, "id">[] }> = [
  {
    theme: "Arrive Kathmandu",
    summary: "Land, settle in Thamel, evening stroll.",
    items: [
      { orderIndex: 0, timeSlot: "Afternoon", type: "transport", title: "Arrive Kathmandu", description: "Transfer to Thamel guesthouse. Rest after travel.", location: "Thamel", estimatedCost: 20, duration: 60 },
      { orderIndex: 1, timeSlot: "Evening", type: "meal", title: "Dinner in Thamel", description: "Dal bhat, momos, or pizza — Thamel has everything.", location: "Thamel", estimatedCost: 10, duration: 60 },
    ],
  },
  {
    theme: "Kathmandu Heritage Tour",
    summary: "UNESCO World Heritage sites — Swayambhunath, Pashupatinath, Boudhanath, Durbar Square.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Swayambhunath Stupa", description: "Monkey Temple — panoramic city views, Buddhist iconography.", location: "Swayambhunath", estimatedCost: 4, duration: 120 },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Pashupatinath + Boudhanath", description: "Hindu cremation ghats on the Bagmati river, then giant Buddhist stupa.", location: "Pashupatinath", estimatedCost: 10, duration: 180 },
      { orderIndex: 2, timeSlot: "Evening", type: "meal", title: "Rooftop restaurant, Thamel", description: "Watch Kathmandu sunset over the temple rooftops.", location: "Thamel", estimatedCost: 12, duration: 90 },
    ],
  },
  {
    theme: "Drive/Fly to Pokhara",
    summary: "Journey to Nepal's adventure capital beside serene Phewa Lake.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "transport", title: "Tourist bus or flight to Pokhara", description: "6-hour scenic bus ($15) or 25-minute flight ($120). Bus passes terraced hillsides and gorges.", location: "Pokhara", estimatedCost: 15, duration: 360, tip: "Take the bus one way for the scenery — fly back to save time." },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Phewa Lake boat ride", description: "Row across the lake to Tal Barahi temple on the island. Annapurna reflects on the water.", location: "Phewa Lake", estimatedCost: 5, duration: 90 },
    ],
  },
  {
    theme: "Sarangkot Sunrise + Pokhara",
    summary: "Pre-dawn hike to Sarangkot for one of Nepal's most spectacular mountain panoramas.",
    items: [
      { orderIndex: 0, timeSlot: "Pre-dawn (5am)", type: "activity", title: "Sarangkot Sunrise (1592m)", description: "Drive or hike to Sarangkot viewpoint for sunrise over Annapurna and Machapuchare (Fishtail Mountain).", location: "Sarangkot", estimatedCost: 5, duration: 120, tip: "Clear view more likely in fall (Oct–Nov). Bring a jacket — cold at sunrise." },
      { orderIndex: 1, timeSlot: "Morning", type: "activity", title: "Paragliding (optional)", description: "Pokhara is one of the world's best paragliding spots. Tandem flight from Sarangkot over the lake.", location: "Pokhara", estimatedCost: 90, duration: 60, tip: "Spring and fall have the most stable thermals for paragliding." },
      { orderIndex: 2, timeSlot: "Afternoon", type: "activity", title: "World Peace Pagoda + Lakeside", description: "Visit the Japanese pagoda on the hill, then stroll the Lakeside promenade with mountain backdrop.", location: "Pokhara Lakeside", estimatedCost: 0, duration: 180 },
    ],
  },
  {
    theme: "Travel to Chitwan National Park",
    summary: "Leave the mountains and enter the jungle — UNESCO World Heritage wildlife reserve.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "transport", title: "Drive to Chitwan (Sauraha)", description: "5-hour tourist bus through the Terai plains to the jungle gateway village.", location: "Sauraha, Chitwan", estimatedCost: 10, duration: 300 },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Tharu cultural village walk", description: "Walk through a traditional Tharu village, learn about indigenous culture and wildlife coexistence.", location: "Sauraha", estimatedCost: 5, duration: 90 },
    ],
  },
  {
    theme: "Chitwan Jungle Safari",
    summary: "Full-day safari in one of Asia's best wildlife reserves.",
    items: [
      { orderIndex: 0, timeSlot: "Early Morning", type: "activity", title: "Sunrise jeep safari", description: "4WD jungle drive for one-horned rhinos, Bengal tigers (rare), elephants, crocodiles, and 600+ bird species.", location: "Chitwan National Park", estimatedCost: 40, duration: 240, tip: "Dawn and dusk are best for wildlife sightings. Wear muted colors." },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Canoe ride on Rapti River", description: "Silent dugout canoe along the river — spot gharial crocodiles and birds from the water.", location: "Rapti River", estimatedCost: 10, duration: 90 },
      { orderIndex: 2, timeSlot: "Evening", type: "activity", title: "Tharu stick dance cultural show", description: "Traditional Tharu performance by firelight at your lodge.", location: "Sauraha", estimatedCost: 5, duration: 60 },
    ],
  },
  {
    theme: "Return to Kathmandu + Departure",
    summary: "Morning safari, afternoon drive back, farewell Nepal.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Final morning walk in jungle", description: "Short guided nature walk near the park border — birds and rhinos active in the morning.", location: "Chitwan", estimatedCost: 0, duration: 120 },
      { orderIndex: 1, timeSlot: "Afternoon", type: "transport", title: "Drive/fly back to Kathmandu", description: "Return to Kathmandu for connecting flight or final night.", location: "Kathmandu", estimatedCost: 15, duration: 300 },
    ],
  },
];

function getItineraryTemplate(trekId: string) {
  if (trekId === "ebc") return EBC_ITINERARY;
  if (trekId === "pokhara-chitwan") return POKHARA_CHITWAN_ITINERARY;
  // For other treks (Annapurna, Langtang, Upper Mustang) use a generic template
  return null;
}

export function generateNepalItinerary(
  input: TripInputData,
  trek: Trek
): ItineraryDay[] {
  const template = getItineraryTemplate(trek.id);
  const days = Math.min(input.days, trek.durationDays.max);

  if (template) {
    // Use pre-built template, trim/pad to match requested days
    const sliced = template.slice(0, days);
    return sliced.map((t, idx) => ({
      dayNumber: idx + 1,
      theme: t.theme,
      summary: t.summary,
      items: t.items.map((item) => ({ ...item, id: undefined })),
    }));
  }

  // Generic multi-day Nepal itinerary for other treks
  const genericDays: ItineraryDay[] = [];

  // Day 1: Kathmandu arrival
  genericDays.push({
    dayNumber: 1,
    theme: "Arrive Kathmandu — Gear Up",
    summary: "Land at Tribhuvan Airport, collect permits, explore Thamel.",
    items: [
      { orderIndex: 0, timeSlot: "Afternoon", type: "transport", title: "Arrive Kathmandu", description: "Immigration, transfer to Thamel.", location: "Kathmandu", estimatedCost: 20, duration: 90 },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Permits & gear", description: `Collect ${trek.permitRequired.join(", ")} at Nepal Tourism Board.`, location: "Thamel", estimatedCost: trek.permitRequired.length * 30, duration: 120 },
    ],
  });

  // Day 2: Kathmandu sightseeing
  genericDays.push({
    dayNumber: 2,
    theme: "Kathmandu Heritage",
    summary: "UNESCO sites: Swayambhunath, Boudhanath, Pashupatinath.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "activity", title: "Swayambhunath Stupa", description: "Monkey Temple — city panorama and Buddhist monuments.", location: "Swayambhunath", estimatedCost: 4, duration: 120 },
      { orderIndex: 1, timeSlot: "Afternoon", type: "activity", title: "Boudhanath + Pashupatinath", description: "Giant stupa and sacred Hindu temples.", location: "Boudhanath", estimatedCost: 8, duration: 180 },
    ],
  });

  // Trek days
  const trekDays = Math.min(days - 3, trek.durationDays.max - 2);
  for (let i = 0; i < trekDays; i++) {
    const isAcclimatizationDay = trek.acclimatizationDays > 0 && i === Math.floor(trekDays / 2);
    genericDays.push({
      dayNumber: genericDays.length + 1,
      theme: isAcclimatizationDay
        ? `${trek.name} — Acclimatization Day`
        : `${trek.name} — Day ${i + 1}`,
      summary: isAcclimatizationDay
        ? "Rest day — hike high, sleep low. Monitor for AMS symptoms."
        : `Trek through ${trek.region} at altitude. Teahouse accommodation tonight.`,
      items: [
        {
          orderIndex: 0,
          timeSlot: "All day",
          type: isAcclimatizationDay ? "rest" : "activity",
          title: isAcclimatizationDay ? "Acclimatization hike" : "Trek stage",
          description: isAcclimatizationDay
            ? "Short hike to higher altitude, return to sleep lower. Drink 4L+ water."
            : `Continue trekking through ${trek.region}. Altitude: ~${Math.round(trek.maxAltitudeM * ((i + 1) / trekDays))}m.`,
          location: trek.region,
          estimatedCost: isAcclimatizationDay ? 0 : 15,
          duration: isAcclimatizationDay ? 240 : 360,
          tip: i === 0 ? "Pack light — a porter carrying 10kg for $20/day lets you enjoy the views." : undefined,
        },
      ],
    });
  }

  // Final day: Return to Kathmandu
  genericDays.push({
    dayNumber: genericDays.length + 1,
    theme: "Return to Kathmandu",
    summary: "Trek out, transport back to Kathmandu, farewell dinner.",
    items: [
      { orderIndex: 0, timeSlot: "Morning", type: "transport", title: "Return transport", description: "Bus or jeep from trailhead back to Kathmandu.", location: "Kathmandu", estimatedCost: 20, duration: 360 },
      { orderIndex: 1, timeSlot: "Evening", type: "meal", title: "Farewell dinner, Thamel", description: "Celebrate your trek over a proper meal and cold Everest beer.", location: "Thamel", estimatedCost: 15, duration: 90 },
    ],
  });

  return genericDays.slice(0, days);
}
