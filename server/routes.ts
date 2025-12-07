import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { updateDoctorStatusSchema, updateAppointmentStatusSchema } from "@shared/schema";
import { authenticateAdmin } from "./middleware/auth";

const SUPABASE_ERROR = {
  status: 503,
  message: "Database connection not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables.",
};

const hasSupabaseConfig = Boolean(
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function registerRoutes(app: Express): Promise<Server> {
  // Apply authentication middleware to all admin API routes
  // In development, we'll skip auth for easier testing
  const isDev = process.env.NODE_ENV === "development";
  const authMiddleware = isDev ? [] : [authenticateAdmin];
  const optionalAuthMiddleware = isDev ? [] : [authenticateAdmin];

  // Middleware to check Supabase configuration
  const checkSupabaseConfig = (_req: any, res: any, next: any) => {
    if (!hasSupabaseConfig) {
      return res.status(SUPABASE_ERROR.status).json({ error: SUPABASE_ERROR.message });
    }
    next();
  };

  // Dashboard stats
  app.get("/api/stats", checkSupabaseConfig, ...authMiddleware, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error: any) {
      console.error('Error fetching stats:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Doctors endpoints
  app.get("/api/doctors", ...authMiddleware, async (req, res) => {
    try {
      const { status, province, specialty, search } = req.query;
      const doctors = await storage.getDoctors({
        status: status as string,
        province: province as string,
        specialty: specialty as string,
        search: search as string,
      });
      res.json(doctors);
    } catch (error: any) {
      console.error('Error fetching doctors:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/doctors/:id", ...authMiddleware, async (req, res) => {
    try {
      const doctor = await storage.getDoctorById(req.params.id);
      if (!doctor) {
        return res.status(404).json({ error: "Doctor not found" });
      }
      res.json(doctor);
    } catch (error: any) {
      console.error('Error fetching doctor:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/doctors/:id/status", ...authMiddleware, async (req, res) => {
    try {
      const { approved } = req.body;
      
      if (typeof approved !== 'boolean') {
        return res.status(400).json({ error: 'approved field must be a boolean' });
      }

      const doctor = await storage.updateDoctorStatus(req.params.id, approved);

      if (!doctor) {
        return res.status(404).json({ error: "Doctor not found" });
      }

      res.json(doctor);
    } catch (error: any) {
      console.error('Error updating doctor status:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Appointments endpoints
  app.get("/api/appointments", ...authMiddleware, async (req, res) => {
    try {
      const { status, date, search } = req.query;
      const appointments = await storage.getAppointments({
        status: status as string,
        date: date as string,
        search: search as string,
      });
      res.json(appointments);
    } catch (error: any) {
      console.error('Error fetching appointments:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/appointments/:id", ...authMiddleware, async (req, res) => {
    try {
      const appointment = await storage.getAppointmentById(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }
      res.json(appointment);
    } catch (error: any) {
      console.error('Error fetching appointment:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/appointments/:id/status", ...authMiddleware, async (req, res) => {
    try {
      const validation = updateAppointmentStatusSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: validation.error.errors });
      }

      const appointment = await storage.updateAppointmentStatus(
        req.params.id,
        validation.data.status
      );

      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      res.json(appointment);
    } catch (error: any) {
      console.error('Error updating appointment status:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Patients endpoints
  app.get("/api/patients", ...authMiddleware, async (req, res) => {
    try {
      const { search } = req.query;
      const patients = await storage.getPatients({
        search: search as string,
      });
      res.json(patients);
    } catch (error: any) {
      console.error('Error fetching patients:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/patients/:id", ...authMiddleware, async (req, res) => {
    try {
      const patient = await storage.getPatientById(req.params.id);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      res.json(patient);
    } catch (error: any) {
      console.error('Error fetching patient:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Patient management endpoints
  app.post("/api/patients", ...authMiddleware, async (req, res) => {
    try {
      const { email, first_name, last_name, phone } = req.body;

      if (!email || !first_name || !last_name) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const patient = await storage.createPatient({
        email,
        first_name,
        last_name,
        phone,
      });

      res.status(201).json(patient);
    } catch (error: any) {
      console.error('Error creating patient:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/patients/:id/password", ...authMiddleware, async (req, res) => {
    try {
      const { newPassword } = req.body;

      if (!newPassword) {
        return res.status(400).json({ error: "New password is required" });
      }

      const result = await storage.resetPatientPassword(req.params.id, newPassword);

      res.json(result);
    } catch (error: any) {
      console.error('Error resetting password:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Impersonation endpoints
  app.post("/api/impersonate/doctor/:id", ...authMiddleware, async (req, res) => {
    try {
      const doctor = await storage.getDoctorById(req.params.id);
      if (!doctor) {
        return res.status(404).json({ error: "Doctor not found" });
      }

      res.json({
        impersonating: doctor,
        adminId: req.user?.id,
      });
    } catch (error: any) {
      console.error('Error impersonating doctor:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/impersonate/patient/:id", ...authMiddleware, async (req, res) => {
    try {
      const patient = await storage.getPatientById(req.params.id);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }

      res.json({
        impersonating: patient,
        adminId: req.user?.id,
      });
    } catch (error: any) {
      console.error('Error impersonating patient:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Activity log endpoints
  app.get("/api/activity-logs", ...authMiddleware, async (req, res) => {
    try {
      const logs = await storage.getActivityLogs({
        adminId: req.user?.id,
        limit: 100,
      });
      res.json(logs);
    } catch (error: any) {
      console.error('Error fetching activity logs:', error);
      res.status(500).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
