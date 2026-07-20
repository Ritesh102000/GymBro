import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentStatus,
  BookingStatus,
  WorkoutLogStatus,
  WorkoutPlanStatus,
} from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '@database/prisma.service';
import type {
  AssignPlanDto,
  CompleteWorkoutDto,
  CreateGoalDto,
  CreatePlanVersionDto,
  CreateWorkoutPlanDto,
  ExerciseSetDto,
  ProgressMeasurementDto,
  ReviewDto,
  SessionNoteDto,
  StartWorkoutDto,
} from './dto/training.dto';

@Injectable()
export class TrainingService {
  constructor(private readonly prisma: PrismaService) {}

  async exercises(query?: string): Promise<object> {
    const rows = await this.prisma.exercise.findMany({
      where: {
        active: true,
        deletedAt: null,
        ...(query ? { name: { contains: query, mode: 'insensitive' } } : {}),
      },
      orderBy: { name: 'asc' },
      take: 200,
    });
    return { data: rows.map((row) => ({ ...row, createdAt: undefined, updatedAt: undefined })) };
  }

  async createGoal(userId: string, input: CreateGoalDto): Promise<object> {
    return this.prisma.goal.create({
      data: {
        clientId: userId,
        title: input.title,
        description: input.description,
        target: (input.target ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async goals(userId: string): Promise<object> {
    return {
      data: await this.prisma.goal.findMany({
        where: { clientId: userId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
    };
  }

  async createPlan(userId: string, input: CreateWorkoutPlanDto): Promise<object> {
    const trainer = await this.trainer(userId);
    return this.prisma.$transaction(async (transaction) => {
      const plan = await transaction.workoutPlan.create({
        data: {
          trainerProfileId: trainer.id,
          title: input.title,
          description: input.description,
          status: WorkoutPlanStatus.DRAFT,
        },
      });
      await transaction.workoutPlanVersion.create({
        data: {
          planId: plan.id,
          version: 1,
          content: input.content as Prisma.InputJsonValue,
          authoredBy: userId,
        },
      });
      return this.planProjection(plan, input.content);
    });
  }

  async createVersion(
    userId: string,
    planId: string,
    input: CreatePlanVersionDto,
  ): Promise<object> {
    const trainer = await this.trainer(userId);
    return this.prisma.$transaction(async (transaction) => {
      const plan = await transaction.workoutPlan.findFirst({
        where: { id: planId, trainerProfileId: trainer.id, deletedAt: null },
      });
      if (!plan)
        throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'Workout plan not found' });
      const version = plan.currentVersion + 1;
      await transaction.workoutPlanVersion.create({
        data: {
          planId,
          version,
          content: input.content as Prisma.InputJsonValue,
          authoredBy: userId,
        },
      });
      const updated = await transaction.workoutPlan.update({
        where: { id: planId },
        data: { currentVersion: version },
      });
      return this.planProjection(updated, input.content);
    });
  }

  async plans(userId: string): Promise<object> {
    const trainer = await this.trainer(userId);
    const plans = await this.prisma.workoutPlan.findMany({
      where: { trainerProfileId: trainer.id, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
    });
    return { data: plans };
  }

  async assign(userId: string, planId: string, input: AssignPlanDto): Promise<object> {
    const trainer = await this.trainer(userId);
    const plan = await this.prisma.workoutPlan.findFirst({
      where: { id: planId, trainerProfileId: trainer.id, deletedAt: null },
    });
    if (!plan)
      throw new NotFoundException({ code: 'PLAN_NOT_FOUND', message: 'Workout plan not found' });
    const relationship = await this.prisma.booking.findFirst({
      where: {
        clientId: input.client_id,
        trainerProfileId: trainer.id,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
      },
    });
    if (!relationship)
      throw new ForbiddenException({
        code: 'CLIENT_RELATIONSHIP_REQUIRED',
        message: 'Client is not assigned',
      });
    const assignment = await this.prisma.workoutAssignment.create({
      data: {
        clientId: input.client_id,
        trainerProfileId: trainer.id,
        planId,
        planVersion: plan.currentVersion,
        status: AssignmentStatus.ASSIGNED,
        startsOn: new Date(input.starts_on),
        endsOn: input.ends_on ? new Date(input.ends_on) : undefined,
      },
    });
    await this.prisma.workoutPlan.update({
      where: { id: planId },
      data: { status: WorkoutPlanStatus.ACTIVE },
    });
    return assignment;
  }

  async assignments(userId: string): Promise<object> {
    const rows = await this.prisma.workoutAssignment.findMany({
      where: { clientId: userId, deletedAt: null },
      orderBy: { assignedAt: 'desc' },
    });
    const versions = await this.prisma.workoutPlanVersion.findMany({
      where: { OR: rows.map((row) => ({ planId: row.planId, version: row.planVersion })) },
    });
    return {
      data: rows.map((row) => ({
        ...row,
        content: versions.find(
          (version) => version.planId === row.planId && version.version === row.planVersion,
        )?.content,
      })),
    };
  }

  async startWorkout(userId: string, input: StartWorkoutDto): Promise<object> {
    const assignment = await this.prisma.workoutAssignment.findFirst({
      where: { id: input.assignment_id, clientId: userId, deletedAt: null },
    });
    if (!assignment)
      throw new NotFoundException({
        code: 'ASSIGNMENT_NOT_FOUND',
        message: 'Assignment not found',
      });
    return this.prisma.workoutLog.upsert({
      where: {
        assignmentId_scheduledOn: {
          assignmentId: assignment.id,
          scheduledOn: new Date(input.scheduled_on),
        },
      },
      create: {
        assignmentId: assignment.id,
        clientId: userId,
        scheduledOn: new Date(input.scheduled_on),
        status: WorkoutLogStatus.IN_PROGRESS,
        startedAt: new Date(),
      },
      update: {},
    });
  }

  async logSet(userId: string, logId: string, input: ExerciseSetDto): Promise<object> {
    const log = await this.prisma.workoutLog.findFirst({
      where: { id: logId, clientId: userId, status: WorkoutLogStatus.IN_PROGRESS },
    });
    if (!log)
      throw new ConflictException({ code: 'WORKOUT_NOT_ACTIVE', message: 'Workout is not active' });
    return this.prisma.exerciseLog.upsert({
      where: {
        workoutLogId_exerciseId_setIndex: {
          workoutLogId: log.id,
          exerciseId: input.exercise_id,
          setIndex: input.set_index,
        },
      },
      create: {
        workoutLogId: log.id,
        exerciseId: input.exercise_id,
        setIndex: input.set_index,
        reps: input.reps,
        weightGrams: input.weight_grams,
        durationSeconds: input.duration_seconds,
        distanceMeters: input.distance_meters,
        effort: input.effort,
        completedAt: new Date(),
      },
      update: {
        reps: input.reps,
        weightGrams: input.weight_grams,
        durationSeconds: input.duration_seconds,
        distanceMeters: input.distance_meters,
        effort: input.effort,
        completedAt: new Date(),
      },
    });
  }

  async completeWorkout(userId: string, logId: string, input: CompleteWorkoutDto): Promise<object> {
    const updated = await this.prisma.workoutLog.updateMany({
      where: { id: logId, clientId: userId, status: WorkoutLogStatus.IN_PROGRESS },
      data: {
        status: WorkoutLogStatus.COMPLETED,
        completedAt: new Date(),
        effort: input.effort,
        notes: input.notes,
      },
    });
    if (updated.count !== 1)
      throw new ConflictException({ code: 'WORKOUT_NOT_ACTIVE', message: 'Workout is not active' });
    return this.prisma.workoutLog.findUniqueOrThrow({ where: { id: logId } });
  }

  async addProgress(userId: string, input: ProgressMeasurementDto): Promise<object> {
    return this.prisma.progressMeasurement.create({
      data: {
        clientId: userId,
        kind: input.kind,
        valueInteger: input.value_integer,
        unit: input.unit,
        measuredAt: new Date(input.measured_at),
      },
    });
  }

  async progress(actorId: string, roles: string[], clientId = actorId): Promise<object> {
    if (clientId !== actorId) {
      const trainer = roles.includes('trainer') ? await this.trainer(actorId) : null;
      const relationship = trainer
        ? await this.prisma.booking.findFirst({
            where: {
              clientId,
              trainerProfileId: trainer.id,
              status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
            },
          })
        : null;
      if (!relationship && !roles.includes('admin'))
        throw new ForbiddenException({
          code: 'PROGRESS_FORBIDDEN',
          message: 'Action is not authorized',
        });
    }
    const measurements = await this.prisma.progressMeasurement.findMany({
      where: { clientId, deletedAt: null },
      orderBy: { measuredAt: 'asc' },
    });
    const workouts = await this.prisma.workoutLog.count({
      where: { clientId, status: WorkoutLogStatus.COMPLETED },
    });
    return { measurements, derived: { completed_workouts: workouts } };
  }

  async addSessionNote(userId: string, sessionId: string, input: SessionNoteDto): Promise<object> {
    const trainer = await this.trainer(userId);
    const session = await this.prisma.trainingSession.findUnique({ where: { id: sessionId } });
    if (!session)
      throw new NotFoundException({ code: 'SESSION_NOT_FOUND', message: 'Session not found' });
    const booking = await this.prisma.booking.findFirst({
      where: { id: session.bookingId, trainerProfileId: trainer.id, clientId: input.client_id },
    });
    if (!booking)
      throw new ForbiddenException({
        code: 'SESSION_FORBIDDEN',
        message: 'Action is not authorized',
      });
    return this.prisma.sessionNote.create({
      data: {
        sessionId,
        trainerProfileId: trainer.id,
        clientId: input.client_id,
        body: input.body,
        clientVisible: input.client_visible,
      },
    });
  }

  async review(userId: string, input: ReviewDto): Promise<object> {
    const booking = await this.prisma.booking.findFirst({
      where: { id: input.booking_id, clientId: userId, status: BookingStatus.COMPLETED },
    });
    if (!booking)
      throw new ForbiddenException({
        code: 'REVIEW_NOT_ELIGIBLE',
        message: 'Completed booking required',
      });
    return this.prisma.review.create({
      data: {
        bookingId: booking.id,
        clientId: userId,
        trainerProfileId: booking.trainerProfileId,
        rating: input.rating,
        body: input.body,
      },
    });
  }

  private async trainer(userId: string): Promise<{ id: string }> {
    const trainer = await this.prisma.trainerProfile.findFirst({
      where: { userId, status: 'APPROVED', deletedAt: null },
    });
    if (!trainer)
      throw new ForbiddenException({
        code: 'TRAINER_REQUIRED',
        message: 'Verified trainer required',
      });
    return trainer;
  }

  private planProjection(
    plan: {
      id: string;
      title: string;
      description: string | null;
      currentVersion: number;
      status: WorkoutPlanStatus;
    },
    content: Record<string, unknown>,
  ): object {
    return {
      id: plan.id,
      title: plan.title,
      description: plan.description,
      current_version: plan.currentVersion,
      status: plan.status.toLowerCase(),
      content,
    };
  }
}
