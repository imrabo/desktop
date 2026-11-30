import { z } from "zod";

export const createAgentSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(5, "Description must be at least 5 characters"),
  organizerName: z.string().min(2, "Organizer name must be at least 2 characters"),
  category: z.string().min(1, "Please select a category"),
  date: z.string().min(1, "Please choose a date"),
  time: z.string().min(1, "Please choose a time"),
  locationName: z.string().min(3, "Location name is required"),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  maxRegistrations: z.coerce.number().min(2, "Minimum registration size is 2").default(10),
});

export type CreateAgentFormValues = z.infer<typeof createAgentSchema>;

export { agentSchema, isAgent } from "./agent.schema";
export type { AgentSchema } from "./agent.schema";
