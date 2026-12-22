import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { TasksService } from './tasks.service';
import { Task, TaskPriority, TaskStatus } from './task.entity';
import { Project } from '../project/project.entity';
import { User } from '../users/user.entity';
import { ProjectMember } from '../project-members/project-member.entity';
import { Label } from './label.entity';
import { Milestone } from '../project/milestone.entity';
import { ActivityService } from '../activity/activity.service';
import { NotificationService } from '../notifications/notification.service';
import { TaskAttachmentsService } from './task-attachments.service';
import { ProjectRole } from '../common/enums/project-role.enum';

describe('TasksService permissions', () => {
  let service: TasksService;

  const taskRepo = { findOne: jest.fn(), save: jest.fn(), remove: jest.fn() };
  const projectRepo = { findOne: jest.fn() };
  const memberRepo = { findOne: jest.fn() };
  const userRepo = { findOne: jest.fn() };
  const activityService = { log: jest.fn() };

  const tenantId = 'tenant-1';
  const projectId = 'project-1';
  const userId = 'user-1';

  const ownerOnlyMessage = 'Only project owners can perform this action';

  function actAs(role: ProjectRole | null) {
    memberRepo.findOne.mockResolvedValue(role ? { role } : null);
  }

  function existingTask(assigneeId?: string) {
    return {
      id: 'task-1',
      status: TaskStatus.PENDING,
      project: { id: projectId },
      assignee: assigneeId ? { id: assigneeId } : null,
    };
  }

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: getRepositoryToken(Task), useValue: taskRepo },
        { provide: getRepositoryToken(Project), useValue: projectRepo },
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: getRepositoryToken(Label), useValue: {} },
        { provide: getRepositoryToken(Milestone), useValue: {} },
        { provide: getRepositoryToken(ProjectMember), useValue: memberRepo },
        { provide: ActivityService, useValue: activityService },
        { provide: NotificationService, useValue: {} },
        { provide: TaskAttachmentsService, useValue: {} },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  describe('createTask', () => {
    beforeEach(() => {
      projectRepo.findOne.mockResolvedValue({ id: projectId });
    });

    it('rejects a project member who is not the owner', async () => {
      actAs(ProjectRole.MEMBER);

      await expect(
        service.createTask(
          'Title',
          'Description',
          projectId,
          tenantId,
          TaskPriority.MEDIUM,
          TaskStatus.PENDING,
          undefined,
          undefined,
          userId,
        ),
      ).rejects.toThrow(ownerOnlyMessage);

      expect(taskRepo.save).not.toHaveBeenCalled();
    });

    it('rejects someone who is not in the project at all', async () => {
      actAs(null);

      await expect(
        service.createTask(
          'Title',
          'Description',
          projectId,
          tenantId,
          TaskPriority.MEDIUM,
          TaskStatus.PENDING,
          undefined,
          undefined,
          userId,
        ),
      ).rejects.toThrow('You are not a member of this project');

      expect(taskRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('updateTask', () => {
    it('rejects a project member who is not the owner', async () => {
      actAs(ProjectRole.MEMBER);
      taskRepo.findOne.mockResolvedValue(existingTask());

      await expect(
        service.updateTask(
          'task-1',
          'New title',
          'Description',
          TaskPriority.LOW,
          tenantId,
          undefined,
          undefined,
          undefined,
          userId,
        ),
      ).rejects.toThrow(ownerOnlyMessage);

      expect(taskRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('deleteTask', () => {
    it('rejects a project member who is not the owner', async () => {
      actAs(ProjectRole.MEMBER);
      taskRepo.findOne.mockResolvedValue(existingTask());

      await expect(
        service.deleteTask('task-1', tenantId, userId),
      ).rejects.toThrow(ownerOnlyMessage);

      expect(taskRepo.remove).not.toHaveBeenCalled();
    });
  });

  describe('updateStatus', () => {
    it('rejects a member who is not the assignee', async () => {
      actAs(ProjectRole.MEMBER);
      taskRepo.findOne.mockResolvedValue(existingTask('someone-else'));

      await expect(
        service.updateStatus('task-1', TaskStatus.IN_PROGRESS, tenantId, userId),
      ).rejects.toThrow(ForbiddenException);

      expect(taskRepo.save).not.toHaveBeenCalled();
    });

    it('lets the assignee change the status of their own task', async () => {
      actAs(ProjectRole.MEMBER);
      taskRepo.findOne.mockResolvedValue(existingTask(userId));
      taskRepo.save.mockImplementation((task: unknown) => Promise.resolve(task));
      userRepo.findOne.mockResolvedValue({ id: userId });

      const result = await service.updateStatus(
        'task-1',
        TaskStatus.IN_PROGRESS,
        tenantId,
        userId,
      );

      expect(result.status).toBe(TaskStatus.IN_PROGRESS);
      expect(taskRepo.save).toHaveBeenCalledTimes(1);
    });

    it('lets the owner change the status of any task', async () => {
      actAs(ProjectRole.OWNER);
      taskRepo.findOne.mockResolvedValue(existingTask('someone-else'));
      taskRepo.save.mockImplementation((task: unknown) => Promise.resolve(task));
      userRepo.findOne.mockResolvedValue({ id: userId });

      const result = await service.updateStatus(
        'task-1',
        TaskStatus.COMPLETED,
        tenantId,
        userId,
      );

      expect(result.status).toBe(TaskStatus.COMPLETED);
    });
  });
});