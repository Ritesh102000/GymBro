import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentPrincipal, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import {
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
import { TrainingService } from './training.service';

@Controller()
export class TrainingController {
  constructor(private readonly training: TrainingService) {}

  @RequirePermissions('training:self:read') @Get('exercises') exercises(
    @Query('q') q?: string,
  ): Promise<object> {
    return this.training.exercises(q);
  }
  @RequirePermissions('training:self:read') @Get('goals') goals(
    @CurrentPrincipal() p: AuthPrincipal,
  ): Promise<object> {
    return this.training.goals(p.userId);
  }
  @RequirePermissions('training:self:write') @Post('goals') goal(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() body: CreateGoalDto,
  ): Promise<object> {
    return this.training.createGoal(p.userId, body);
  }
  @RequirePermissions('training:trainer:write') @Get('workout-plans') plans(
    @CurrentPrincipal() p: AuthPrincipal,
  ): Promise<object> {
    return this.training.plans(p.userId);
  }
  @RequirePermissions('training:trainer:write') @Post('workout-plans') plan(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() body: CreateWorkoutPlanDto,
  ): Promise<object> {
    return this.training.createPlan(p.userId, body);
  }
  @RequirePermissions('training:trainer:write') @Post('workout-plans/:id/versions') version(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: CreatePlanVersionDto,
  ): Promise<object> {
    return this.training.createVersion(p.userId, id, body);
  }
  @RequirePermissions('training:trainer:write') @Post('workout-plans/:id/assignments') assign(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: AssignPlanDto,
  ): Promise<object> {
    return this.training.assign(p.userId, id, body);
  }
  @RequirePermissions('training:self:read') @Get('workout-assignments') assignments(
    @CurrentPrincipal() p: AuthPrincipal,
  ): Promise<object> {
    return this.training.assignments(p.userId);
  }
  @RequirePermissions('training:self:write') @Post('workout-logs') start(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() body: StartWorkoutDto,
  ): Promise<object> {
    return this.training.startWorkout(p.userId, body);
  }
  @RequirePermissions('training:self:write') @Post('workout-logs/:id/sets') set(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: ExerciseSetDto,
  ): Promise<object> {
    return this.training.logSet(p.userId, id, body);
  }
  @RequirePermissions('training:self:write') @Post('workout-logs/:id/complete') complete(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: CompleteWorkoutDto,
  ): Promise<object> {
    return this.training.completeWorkout(p.userId, id, body);
  }
  @RequirePermissions('training:self:write') @Post('progress/measurements') measurement(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() body: ProgressMeasurementDto,
  ): Promise<object> {
    return this.training.addProgress(p.userId, body);
  }
  @RequirePermissions('training:self:read') @Get('progress') progress(
    @CurrentPrincipal() p: AuthPrincipal,
  ): Promise<object> {
    return this.training.progress(p.userId, p.roles);
  }
  @RequirePermissions('training:self:read') @Get('clients/:id/progress') clientProgress(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
  ): Promise<object> {
    return this.training.progress(p.userId, p.roles, id);
  }
  @RequirePermissions('training:trainer:write') @Post('training-sessions/:id/notes') note(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
    @Body() body: SessionNoteDto,
  ): Promise<object> {
    return this.training.addSessionNote(p.userId, id, body);
  }
  @RequirePermissions('training:self:write') @Post('reviews') review(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() body: ReviewDto,
  ): Promise<object> {
    return this.training.review(p.userId, body);
  }
}
