import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Card, PrimaryButton, ScreenHeader, ui } from "@/components/ui";
import { rupees } from "@/data";
import {
  createPackage,
  firstPackageStartDate,
  movePackageStartDate,
  payForPackage,
  quotePackage,
  recurringOptions,
  type PackageQuote,
  type RecurringOption,
} from "@/packages";
import { colors } from "@/theme";

const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const time = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const weekLabel = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
const unavailableLabel = (option: RecurringOption) => {
  const blocked = (option.occurrences ?? []).filter(
    (occurrence) => occurrence.status !== "available",
  );
  if (blocked.length === 0) return "Unavailable";
  const state = blocked.some((occurrence) => occurrence.status === "booked")
    ? "Booked"
    : blocked.some((occurrence) => occurrence.status === "held")
      ? "On hold"
      : "Unavailable";
  const dates = blocked
    .map((occurrence) =>
      new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
      }).format(new Date(`${occurrence.date}T12:00:00`)),
    )
    .join(", ");
  return `${state} · ${dates}`;
};

export default function Booking() {
  const { trainerId = "" } = useLocalSearchParams<{ trainerId: string }>();
  const [startDate, setStartDate] = useState(firstPackageStartDate);
  const availability = useQuery({
    queryKey: ["recurring-options", trainerId, startDate],
    queryFn: () => recurringOptions(trainerId, startDate),
    enabled: Boolean(trainerId),
  });
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [quote, setQuote] = useState<PackageQuote | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const selections = useMemo(
    () =>
      Object.entries(selected)
        .map(([weekday, start_minute]) => ({
          weekday: Number(weekday),
          start_minute,
        }))
        .sort((a, b) => a.weekday - b.weekday),
    [selected],
  );
  const grouped =
    availability.data?.options.reduce<Record<number, RecurringOption[]>>(
      (all, option) => {
        (all[option.weekday] ??= []).push(option);
        return all;
      },
      {},
    ) ?? {};
  function choose(option: RecurringOption) {
    if (!option.available) return;
    setQuote(null);
    setSelected((current) =>
      current[option.weekday] === option.start_minute
        ? Object.fromEntries(
            Object.entries(current).filter(
              ([day]) => Number(day) !== option.weekday,
            ),
          )
        : { ...current, [option.weekday]: option.start_minute },
    );
  }
  const input = { trainer_id: trainerId, start_date: startDate, selections };
  async function review() {
    try {
      setBusy(true);
      setStatus("Checking all 3 weeks…");
      setQuote(await quotePackage(input));
      setStatus("");
    } catch (error) {
      setStatus(
        error instanceof Error ? error.message : "Could not quote package",
      );
    } finally {
      setBusy(false);
    }
  }
  async function purchase() {
    try {
      setBusy(true);
      setStatus("Holding every session…");
      const enrollment = await createPackage(input);
      setStatus("Confirming upfront payment…");
      await payForPackage(enrollment.id);
      router.replace("/(tabs)/bookings");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={ui.screen}>
      <ScrollView contentContainerStyle={[ui.content, { paddingBottom: 35 }]}>
        <Pressable onPress={() => router.back()}>
          <Text style={s.back}>← Trainer profile</Text>
        </Pressable>
        <ScreenHeader eyebrow="3-WEEK COACHING" title="Build your schedule" />
        <Text style={ui.body}>
          Choose one hour on 3–6 different weekdays. The package runs for 21
          days from your selected start date. Every 7-day window has the same
          selected classes; Sunday is always rest.
        </Text>
        <View style={s.weekRow}>
          <Pressable
            disabled={startDate === firstPackageStartDate()}
            onPress={() => {
              setStartDate((value) => movePackageStartDate(value, -1));
              setSelected({});
              setQuote(null);
            }}
          >
            <Text style={s.weekAction}>← Previous day</Text>
          </Pressable>
          <View>
            <Text style={s.weekCaption}>PACKAGE STARTS</Text>
            <Text style={s.week}>{weekLabel(startDate)}</Text>
          </View>
          <Pressable
            onPress={() => {
              setStartDate((value) => movePackageStartDate(value, 1));
              setSelected({});
              setQuote(null);
            }}
          >
            <Text style={s.weekAction}>Next day →</Text>
          </Pressable>
        </View>
        {availability.isLoading ? (
          <Text style={s.note}>Loading recurring availability…</Text>
        ) : availability.isError ? (
          <Text style={s.error}>
            {availability.error instanceof Error
              ? availability.error.message
              : "Could not load availability"}
          </Text>
        ) : (
          Object.entries(grouped)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([weekday, slots]) => (
              <Card style={s.day} key={weekday}>
                <View style={s.dayHead}>
                  <Text style={s.dayName}>{dayNames[Number(weekday)]}</Text>
                  <Text style={s.note}>
                    {selected[Number(weekday)] === undefined
                      ? "Rest day"
                      : "Selected"}
                  </Text>
                </View>
                <View style={s.slots}>
                  {slots.map((slot) => (
                    <Pressable
                      disabled={!slot.available}
                      accessibilityLabel={`${time(slot.start_minute)} ${slot.available ? "available for all three weeks" : unavailableLabel(slot)}`}
                      key={`${slot.weekday}-${slot.start_minute}`}
                      onPress={() => choose(slot)}
                      style={[
                        s.slot,
                        !slot.available && s.slotUnavailable,
                        selected[slot.weekday] === slot.start_minute &&
                          s.slotSelected,
                      ]}
                    >
                      <Text
                        style={[
                          s.slotText,
                          !slot.available && s.slotTextUnavailable,
                          selected[slot.weekday] === slot.start_minute &&
                            s.slotTextSelected,
                        ]}
                      >
                        {time(slot.start_minute)}
                      </Text>
                      <Text
                        style={[
                          s.slotState,
                          selected[slot.weekday] === slot.start_minute &&
                            s.slotTextSelected,
                        ]}
                      >
                        {slot.available ? "Available" : unavailableLabel(slot)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </Card>
            ))
        )}
        <View style={s.summary}>
          <View>
            <Text style={s.label}>DAYS / WEEK</Text>
            <Text style={s.value}>{selections.length} of 3–6</Text>
          </View>
          <View>
            <Text style={s.label}>TOTAL SESSIONS</Text>
            <Text style={s.value}>{selections.length * 3}</Text>
          </View>
        </View>
        {quote ? (
          <Card style={s.checkout}>
            <Text style={s.label}>FULL UPFRONT TOTAL</Text>
            <Text style={s.total}>{rupees(quote.total_price_paise)}</Text>
            <Text style={s.note}>
              {quote.session_count} one-hour sessions · integer paise
            </Text>
            <PrimaryButton
              disabled={busy}
              label={busy ? "Confirming…" : "Pay & become a client"}
              icon="lock-closed"
              onPress={() => void purchase()}
            />
          </Card>
        ) : (
          <PrimaryButton
            disabled={busy || selections.length < 3 || selections.length > 6}
            label={busy ? "Checking…" : "Review package total"}
            icon="arrow-forward"
            onPress={() => void review()}
          />
        )}{" "}
        {status ? (
          <Text accessibilityRole="alert" style={s.error}>
            {status}
          </Text>
        ) : null}
        <Text style={s.legal}>
          Checkout reserves every selected session for 10 minutes. Private chat
          unlocks only after payment is verified.
        </Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  back: {
    color: colors.violet,
    fontSize: 11,
    fontWeight: "900",
    marginBottom: 24,
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 22,
  },
  weekAction: { color: colors.violet, fontWeight: "800", fontSize: 11 },
  weekCaption: {
    fontSize: 8,
    color: colors.muted,
    fontWeight: "900",
    letterSpacing: 1,
    textAlign: "center",
  },
  week: {
    fontWeight: "900",
    color: colors.ink,
    textAlign: "center",
    marginTop: 3,
  },
  day: { marginBottom: 10, padding: 14 },
  dayHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  dayName: { fontSize: 16, fontWeight: "900", color: colors.ink },
  note: { fontSize: 10, color: colors.muted },
  slots: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slot: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  slotUnavailable: { backgroundColor: "#F0F0EC", opacity: 0.72 },
  slotSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  slotText: { fontWeight: "800", color: colors.ink },
  slotState: { fontSize: 8, color: colors.muted, marginTop: 3 },
  slotTextUnavailable: { color: colors.muted },
  slotTextSelected: { color: colors.lime },
  summary: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 22,
  },
  label: {
    fontSize: 9,
    color: colors.muted,
    fontWeight: "900",
    letterSpacing: 1,
  },
  value: { fontSize: 16, color: colors.ink, fontWeight: "900", marginTop: 4 },
  checkout: { gap: 12, marginBottom: 10, backgroundColor: "#EFECFF" },
  total: { fontSize: 34, fontWeight: "900", color: colors.ink },
  error: { color: colors.danger, fontSize: 11, marginTop: 12 },
  legal: {
    fontSize: 9,
    color: colors.muted,
    lineHeight: 14,
    textAlign: "center",
    marginTop: 14,
  },
});
