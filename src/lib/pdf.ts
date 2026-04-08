"use client";

import { jsPDF } from "jspdf";
import type { TripResponse, DestinationResult } from "@/types/trip";

export function downloadTripPDF(trip: TripResponse) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = 20;

  const checkPageBreak = (needed: number) => {
    if (y + needed > doc.internal.pageSize.getHeight() - 20) {
      doc.addPage();
      y = 20;
    }
  };

  // Title
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("SnapTrip Trip Plan", margin, y);
  y += 10;

  // Trip summary
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(100);
  const summary = `${trip.input.days} days | $${trip.input.budget.toLocaleString()} budget | ${trip.input.travelerType} | ${trip.input.season} | From: ${trip.input.departureCity}`;
  doc.text(summary, margin, y);
  y += 4;
  if (trip.input.destinationCountry) {
    doc.text(`Destination: ${trip.input.destinationCountry}`, margin, y);
    y += 4;
  }
  doc.text(`Generated: ${new Date(trip.createdAt).toLocaleDateString()}`, margin, y);
  y += 8;

  // Divider
  doc.setDrawColor(200);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Total estimated cost
  const totalCost = trip.destinations.reduce((sum, d) => sum + d.estimatedTotal.realistic, 0);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0);
  doc.text(`Estimated Total: $${totalCost.toLocaleString()}`, margin, y);
  y += 10;

  // Each destination
  trip.destinations.forEach((dest) => {
    checkPageBreak(40);

    // Destination header
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text(`#${dest.rank} ${dest.name}, ${dest.country}`, margin, y);
    y += 7;

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.text(`${dest.daysAllocated} days | Est. $${dest.estimatedTotal.realistic.toLocaleString()} | Fit: ${Math.round(dest.scores.tripFitScore * 100)}%`, margin, y);
    y += 5;

    // Why this destination
    doc.setFontSize(9);
    doc.setTextColor(60);
    const whyLines = doc.splitTextToSize(dest.whyThisDestination, contentWidth);
    checkPageBreak(whyLines.length * 4 + 10);
    doc.text(whyLines, margin, y);
    y += whyLines.length * 4 + 4;

    // Itinerary
    dest.itinerary.forEach((day) => {
      checkPageBreak(20);

      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(0);
      doc.text(`Day ${day.dayNumber}: ${day.theme}`, margin, y);
      y += 5;

      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80);
      const summaryLines = doc.splitTextToSize(day.summary, contentWidth);
      doc.text(summaryLines, margin, y);
      y += summaryLines.length * 3.5 + 2;

      day.items.forEach((item) => {
        checkPageBreak(12);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(60);
        const itemText = `${item.timeSlot}  ${item.title} — $${item.estimatedCost}`;
        doc.text(itemText, margin + 4, y);
        y += 3.5;

        if (item.tip) {
          doc.setTextColor(120);
          doc.setFontSize(7);
          const tipLines = doc.splitTextToSize(`Tip: ${item.tip}`, contentWidth - 8);
          doc.text(tipLines, margin + 8, y);
          y += tipLines.length * 3;
        }
      });
      y += 3;
    });

    // Budget breakdown
    checkPageBreak(20);
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0);
    doc.text("Budget Breakdown", margin, y);
    y += 5;

    dest.budgetBreakdown.forEach((item) => {
      checkPageBreak(6);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(60);
      doc.text(`${item.label}: $${item.amount.realistic}${item.perDay ? "/day" : ""}`, margin + 4, y);
      y += 3.5;
    });
    y += 4;

    // Accommodations
    if (dest.accommodations.length > 0) {
      checkPageBreak(15);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(0);
      doc.text("Where to Stay", margin, y);
      y += 5;

      dest.accommodations.forEach((acc) => {
        checkPageBreak(8);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(60);
        doc.text(`${acc.name} (${acc.type}) — $${acc.pricePerNight}/night${acc.neighborhood ? ` — ${acc.neighborhood}` : ""}`, margin + 4, y);
        y += 3.5;
      });
      y += 4;
    }

    // Restaurants
    if (dest.restaurants.length > 0) {
      checkPageBreak(15);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(0);
      doc.text("Where to Eat", margin, y);
      y += 5;

      dest.restaurants.forEach((r) => {
        checkPageBreak(8);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(60);
        doc.text(`${r.name} (${r.cuisine}, ${r.meal}) — ${"$".repeat(r.priceLevel)}`, margin + 4, y);
        y += 3.5;
      });
      y += 4;
    }

    // Separator between destinations
    checkPageBreak(10);
    doc.setDrawColor(220);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;
  });

  // Footer
  checkPageBreak(15);
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text("Generated by SnapTrip — snaptripai.com", margin, y);

  // Save
  const destNames = trip.destinations.map((d) => d.name).join("-");
  doc.save(`SnapTrip-${destNames}-${trip.input.days}days.pdf`);
}
