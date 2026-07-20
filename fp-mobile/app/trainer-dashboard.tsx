import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { api } from "@/api";
import { Card, PrimaryButton, ScreenHeader, ui } from "@/components/ui";
import { colors } from "@/theme";

type Range = { weekday: number; start_minute: number; end_minute: number };
type Weekly = { timezone: string; version: number; ranges: Range[] };
type Client = {
  id: string;
  name: string;
  status: string;
  starts_at: string;
  ends_at: string;
};
const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const hour = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:00`;

export default function TrainerDashboard() {
  const availability = useQuery({
    queryKey: ["trainer-availability"],
    queryFn: () => api<Weekly>("/availability/weekly"),
  });
  const clients = useQuery({
    queryKey: ["trainer-clients"],
    queryFn: () => api<{ data: Client[] }>("/trainer/clients"),
  });
  const [draft, setDraft] = useState<Range[] | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const ranges = draft ?? availability.data?.ranges ?? [];
  function toggle(weekday: number) {
    setDraft(
      ranges.some((item) => item.weekday === weekday)
        ? ranges.filter((item) => item.weekday !== weekday)
        : [...ranges, { weekday, start_minute: 360, end_minute: 600 }],
    );
  }
  function move(
    weekday: number,
    field: "start_minute" | "end_minute",
    delta: number,
  ) {
    setDraft(
      ranges.map((item) => {
        if (item.weekday !== weekday) return item;
        const next = Math.max(
          field === "start_minute" ? 0 : item.start_minute + 60,
          Math.min(
            field === "start_minute" ? item.end_minute - 60 : 1440,
            item[field] + delta,
          ),
        );
        return { ...item, [field]: next };
      }),
    );
  }
  async function save() {
    try {
      setBusy(true);
      setStatus("Saving and generating 8 weeks…");
      const result = await api<Weekly & { created: number }>(
        "/availability/weekly",
        {
          method: "PUT",
          idempotent: true,
          body: JSON.stringify({
            timezone: availability.data?.timezone ?? "Asia/Kolkata",
            buffer_minutes: 0,
            version: availability.data?.version ?? 0,
            ranges: ranges.map(({ weekday, start_minute, end_minute }) => ({
              weekday,
              start_minute,
              end_minute,
            })),
          }),
        },
      );
      setDraft(result.ranges);
      setStatus(`Saved · ${result.created ?? 0} new slots generated`);
      await availability.refetch();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={ui.screen}>
      <ScrollView contentContainerStyle={[ui.content, { paddingBottom: 35 }]}>
        <Pressable onPress={() => router.back()}>
          <Text style={s.back}>← Profile</Text>
        </Pressable>
        <ScreenHeader eyebrow="TRAINER WORKSPACE" title="Working hours" />
        <Text style={ui.body}>
          Choose your Monday–Saturday working hours. Sunday is always a rest
          day.
        </Text>
        <View style={s.stats}>
          <Card style={s.stat}>
            <Text style={s.value}>{ranges.length}</Text>
            <Text style={s.label}>working days</Text>
          </Card>
          <Card style={s.stat}>
            <Text style={s.value}>
              {clients.data?.data.filter((item) => item.status === "active")
                .length ?? 0}
            </Text>
            <Text style={s.label}>paid clients</Text>
          </Card>
        </View>
        {days.map((day, index) => {
          const weekday = index + 1;
          const range = ranges.find((item) => item.weekday === weekday);
          return (
            <Card style={[s.day, range && s.dayOn]} key={day}>
              <View style={s.dayHead}>
                <Text style={s.dayName}>{day}</Text>
                <Switch
                  value={Boolean(range)}
                  onValueChange={() => toggle(weekday)}
                  trackColor={{ true: colors.violet }}
                />
              </View>
              {range ? (
                <View style={s.times}>
                  <View style={s.timeBlock}>
                    <Text style={s.label}>FROM</Text>
                    <View style={s.stepper}>
                      <Pressable
                        onPress={() => move(weekday, "start_minute", -60)}
                      >
                        <Text style={s.step}>−</Text>
                      </Pressable>
                      <Text style={s.time}>{hour(range.start_minute)}</Text>
                      <Pressable
                        onPress={() => move(weekday, "start_minute", 60)}
                      >
                        <Text style={s.step}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                  <View style={s.timeBlock}>
                    <Text style={s.label}>UNTIL</Text>
                    <View style={s.stepper}>
                      <Pressable
                        onPress={() => move(weekday, "end_minute", -60)}
                      >
                        <Text style={s.step}>−</Text>
                      </Pressable>
                      <Text style={s.time}>{hour(range.end_minute)}</Text>
                      <Pressable
                        onPress={() => move(weekday, "end_minute", 60)}
                      >
                        <Text style={s.step}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : (
                <Text style={s.off}>Not working</Text>
              )}
            </Card>
          );
        })}
        <PrimaryButton
          disabled={busy || !availability.data}
          label={busy ? "Saving…" : "Save working hours"}
          onPress={() => void save()}
          icon="calendar"
        />
        {status ? <Text style={s.status}>{status}</Text> : null}
        <Text style={[ui.sectionTitle, { marginTop: 30 }]}>Your clients</Text>
        {clients.data?.data.length ? (
          clients.data.data.map((client) => (
            <Card style={s.client} key={client.id}>
              <View>
                <Text style={s.clientName}>{client.name}</Text>
                <Text style={s.off}>
                  {new Date(client.starts_at).toLocaleDateString()} –{" "}
                  {new Date(client.ends_at).toLocaleDateString()}
                </Text>
              </View>
              <Pressable onPress={() => router.push("/(tabs)/messages")}>
                <Text style={s.message}>Message →</Text>
              </Pressable>
            </Card>
          ))
        ) : (
          <Card>
            <Text style={ui.body}>
              Clients appear after the complete three-week payment is verified.
            </Text>
          </Card>
        )}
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
  stats: { flexDirection: "row", gap: 8, marginVertical: 22 },
  stat: { flex: 1, padding: 14 },
  value: { fontSize: 26, fontWeight: "900", color: colors.ink },
  label: {
    fontSize: 8,
    fontWeight: "900",
    color: colors.muted,
    textTransform: "uppercase",
  },
  day: { marginBottom: 9, padding: 14 },
  dayOn: { borderColor: "#B5A9FF", backgroundColor: "#F4F1FF" },
  dayHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dayName: { fontSize: 15, fontWeight: "900", color: colors.ink },
  times: { flexDirection: "row", gap: 12, marginTop: 12 },
  timeBlock: { flex: 1 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 8,
    marginTop: 4,
  },
  step: {
    fontSize: 22,
    color: colors.violet,
    fontWeight: "900",
    paddingHorizontal: 5,
  },
  time: { fontWeight: "900", color: colors.ink },
  off: { fontSize: 10, color: colors.muted, marginTop: 5 },
  status: {
    fontSize: 10,
    color: colors.violet,
    fontWeight: "800",
    marginTop: 10,
    textAlign: "center",
  },
  client: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  clientName: { fontWeight: "900", color: colors.ink },
  message: { color: colors.violet, fontSize: 10, fontWeight: "900" },
});
