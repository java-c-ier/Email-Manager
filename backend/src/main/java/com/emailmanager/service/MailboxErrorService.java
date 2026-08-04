package com.emailmanager.service;

import com.emailmanager.dto.ErrorLogDto;
import com.emailmanager.entity.MailboxConfig;
import com.emailmanager.entity.MailboxErrorLog;
import com.emailmanager.exception.NotFoundException;
import com.emailmanager.repository.MailboxConfigRepository;
import com.emailmanager.repository.MailboxErrorLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class MailboxErrorService {

    private static final Logger log = LoggerFactory.getLogger(MailboxErrorService.class);

    private final MailboxErrorLogRepository errorLogRepository;
    private final MailboxConfigRepository mailboxConfigRepository;

    public MailboxErrorService(MailboxErrorLogRepository errorLogRepository, MailboxConfigRepository mailboxConfigRepository) {
        this.errorLogRepository = errorLogRepository;
        this.mailboxConfigRepository = mailboxConfigRepository;
    }

    @Async("errorLogExecutor")
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void logAsync(String mailboxConfigId, String operation, String errorCode,
                         String triggeredBy, Exception ex) {
        try {
            MailboxConfig config = mailboxConfigRepository.findById(mailboxConfigId).orElse(null);
            if (config == null) {
                log.warn("Cannot log error — mailbox config not found: {}", mailboxConfigId);
                return;
            }
            MailboxErrorLog entry = new MailboxErrorLog();
            entry.setMailboxConfig(config);
            entry.setOperation(operation);
            entry.setErrorCode(errorCode);
            entry.setErrorType(ex.getClass().getSimpleName());
            entry.setMessage(ex.getMessage() != null ? ex.getMessage() : ex.getClass().getName());
            entry.setStackTrace(stackTrace(ex));
            entry.setTriggeredBy(triggeredBy);
            errorLogRepository.save(entry);
        } catch (Exception e) {
            log.error("Failed to persist error log for mailbox {}: {}", mailboxConfigId, e.getMessage());
        }
    }

    @Transactional(readOnly = true)
    public List<ErrorLogDto> getByMailbox(String mailboxConfigId, int page, int size) {
        Page<MailboxErrorLog> rows = errorLogRepository.findByMailboxConfigId(
            mailboxConfigId, PageRequest.of(page, size, Sort.by("createdDate").descending()));
        return rows.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<ErrorLogDto> getAll(int page, int size) {
        Page<MailboxErrorLog> rows = errorLogRepository.findAllWithMailbox(
            PageRequest.of(page, size, Sort.by("createdDate").descending()));
        return rows.stream().map(this::toDto).collect(Collectors.toList());
    }

    @Transactional
    public void markResolved(String errorId) {
        MailboxErrorLog log = errorLogRepository.findById(errorId)
            .orElseThrow(() -> new NotFoundException("ErrorLog", errorId));
        log.setResolved(true);
        errorLogRepository.save(log);
    }

    private ErrorLogDto toDto(MailboxErrorLog e) {
        ErrorLogDto dto = new ErrorLogDto();
        dto.setId(e.getId());
        dto.setMailboxConfigId(e.getMailboxConfig().getId());
        dto.setMailboxName(e.getMailboxConfig().getConfigName());
        dto.setErrorCode(e.getErrorCode());
        dto.setErrorType(e.getErrorType());
        dto.setMessage(e.getMessage());
        dto.setStackTrace(e.getStackTrace());
        dto.setOperation(e.getOperation());
        dto.setTriggeredBy(e.getTriggeredBy());
        dto.setResolved(e.isResolved());
        dto.setCreatedDate(e.getCreatedDate());
        return dto;
    }

    private String stackTrace(Exception ex) {
        StringWriter sw = new StringWriter();
        ex.printStackTrace(new PrintWriter(sw));
        String trace = sw.toString();
        return trace.length() > 8000 ? trace.substring(0, 8000) + "...[truncated]" : trace;
    }
}
